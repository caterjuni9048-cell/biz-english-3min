package com.bizeng3min.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * 앱 안에서 새 버전 설치 파일(APK)을 받아 안드로이드 설치 화면을 바로 띄운다.
 * - info(): 지금 설치된 앱의 빌드 번호(versionCode)
 * - install({url, sha256}): 받기 → 지문(sha256) 대조 → (처음 한 번) '이 출처 허용' 설정 화면 → 설치 화면
 *   받는 동안 "progress" 이벤트({pct})를 보낸다. 이미 받아 둔 같은 파일이 있으면 다시 받지 않는다.
 * - 앱이 켜질 때: 이미 설치가 끝난(또는 더 낡은) 설치 파일이 캐시에 남아 있으면 지운다(약 40MB).
 * 안드로이드 보안 규칙상 마지막 '설치' 버튼은 사용자가 한 번 눌러야 한다.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdater extends Plugin {

    private File pendingApk = null;

    @Override
    public void load() {
        super.load();
        // 지난 업데이트 때 받은 설치 파일 정리: 지금 앱보다 새 버전이 아니면 필요 없다
        try {
            File old = new File(getContext().getCacheDir(), "update.apk");
            File part = new File(getContext().getCacheDir(), "update.part");
            if (part.exists()) part.delete();
            if (old.exists()) {
                long mine = myCode();
                PackageInfo a = getContext().getPackageManager().getPackageArchiveInfo(old.getPath(), 0);
                long theirs = a == null ? -1 : (Build.VERSION.SDK_INT >= 28 ? a.getLongVersionCode() : a.versionCode);
                if (theirs <= mine) old.delete();
            }
        } catch (Exception ignored) {
        }
    }

    private long myCode() throws Exception {
        Context c = getContext();
        PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
        return Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
    }

    private static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) md.update(b, 0, n);
        }
        StringBuilder sb = new StringBuilder();
        for (byte x : md.digest()) sb.append(String.format("%02x", x));
        return sb.toString();
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        try {
            Context c = getContext();
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            r.put("code", myCode());
            r.put("name", pi.versionName);
        } catch (Exception e) {
            r.put("code", 0);
        }
        call.resolve(r);
    }

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("bad url");
            return;
        }
        String want = call.getString("sha256");
        final String sha = want == null ? "" : want.trim().toLowerCase().replace("sha256:", "");
        new Thread(() -> {
            File out = new File(getContext().getCacheDir(), "update.apk");
            File part = new File(getContext().getCacheDir(), "update.part");
            HttpURLConnection con = null;
            try {
                // 지난번에 받아 둔 파일이 지문까지 같으면 다시 받지 않는다(허용 화면에서 그냥 돌아온 경우 등)
                if (!sha.isEmpty() && out.exists() && sha.equals(sha256(out))) {
                    finish(call, out);
                    return;
                }
                if (out.exists()) out.delete();
                String u = url;
                boolean ok = false;
                // GitHub 받기 주소는 다른 주소로 넘겨 주므로 직접 따라간다(최대 5번)
                for (int hop = 0; hop < 5; hop++) {
                    con = (HttpURLConnection) new URL(u).openConnection();
                    con.setInstanceFollowRedirects(false);
                    con.setConnectTimeout(20000);
                    con.setReadTimeout(30000);
                    int st = con.getResponseCode();
                    if (st >= 300 && st < 400) {
                        u = con.getHeaderField("Location");
                        con.disconnect();
                        if (u == null || !u.startsWith("https://")) throw new Exception("redirect");
                        continue;
                    }
                    if (st != 200) throw new Exception("http " + st);
                    ok = true;
                    break;
                }
                if (!ok) throw new Exception("too many redirects");
                long total = con.getContentLengthLong();
                long got = 0;
                int last = -1;
                try (InputStream in = con.getInputStream(); OutputStream os = new FileOutputStream(part)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        os.write(buf, 0, n);
                        got += n;
                        if (total > 0) {
                            int pct = (int) (got * 100 / total);
                            if (pct != last) {
                                last = pct;
                                JSObject p = new JSObject();
                                p.put("pct", pct);
                                notifyListeners("progress", p);
                            }
                        }
                    }
                }
                if (total > 0 && got != total) throw new Exception("incomplete");
                // 받은 파일의 지문이 GitHub에 적힌 지문과 다르면(깨짐·바꿔치기) 설치하지 않는다
                if (!sha.isEmpty() && !sha.equals(sha256(part))) {
                    part.delete();
                    throw new Exception("checksum");
                }
                if (!part.renameTo(out)) throw new Exception("rename");
                finish(call, out);
            } catch (Exception e) {
                part.delete();
                call.reject("download failed: " + e.getMessage());
            } finally {
                if (con != null) con.disconnect();
            }
        }).start();
    }

    private void finish(PluginCall call, File out) {
        pendingApk = out;
        JSObject r = new JSObject();
        if (!getContext().getPackageManager().canRequestPackageInstalls()) {
            // 처음 한 번: '이 출처의 앱 설치 허용' 화면. 허용하고 돌아오면 handleOnResume에서 이어서 설치
            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName()));
            s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(s);
            r.put("status", "permission");
        } else {
            launchInstaller();
            r.put("status", "installer");
        }
        call.resolve(r);
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (pendingApk != null && pendingApk.exists()
                && getContext().getPackageManager().canRequestPackageInstalls()) {
            launchInstaller();
        }
    }

    private void launchInstaller() {
        File f = pendingApk;
        pendingApk = null;
        if (f == null || !f.exists()) return;
        Context c = getContext();
        Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", f);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        c.startActivity(i);
        JSObject p = new JSObject();
        p.put("pct", 100);
        p.put("installer", true);
        notifyListeners("progress", p);
    }
}
