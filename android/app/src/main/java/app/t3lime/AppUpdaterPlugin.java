package app.t3lime;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Self-update for APKs distributed outside Google Play (docs/project/AUTO_UPDATES.md §4).
 * Resumable download (HTTP Range) into app-private external storage, SHA-256 integrity check,
 * signing-certificate check against the INSTALLED app, then hand-off to the system installer.
 * Never installs silently: Android always shows its own confirmation screen.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static String hex(byte[] bytes) {
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) sb.append(String.format(Locale.ROOT, "%02X", b));
        return sb.toString();
    }

    /** Normalised fingerprint: uppercase hex without separators. */
    private static String norm(String fp) {
        return fp == null ? "" : fp.replace(":", "").replace(" ", "").toUpperCase(Locale.ROOT);
    }

    private static String certSha256(Signature sig) throws Exception {
        return hex(MessageDigest.getInstance("SHA-256").digest(sig.toByteArray()));
    }

    @SuppressWarnings("deprecation")
    private static Signature[] signers(PackageInfo info) {
        if (info == null) return null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && info.signingInfo != null) {
            return info.signingInfo.hasMultipleSigners() ? info.signingInfo.getApkContentsSigners() : info.signingInfo.getSigningCertificateHistory();
        }
        return info.signatures;
    }

    @SuppressWarnings("deprecation")
    private PackageInfo installedInfo() throws PackageManager.NameNotFoundException {
        PackageManager pm = getContext().getPackageManager();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        return pm.getPackageInfo(getContext().getPackageName(), flags);
    }

    @PluginMethod
    public void getInfo(PluginCall call) {
        try {
            PackageInfo pi = installedInfo();
            Signature[] s = signers(pi);
            JSObject ret = new JSObject();
            ret.put("versionCode", PackageInfoCompat.getLongVersionCode(pi));
            ret.put("versionName", pi.versionName);
            ret.put("signerSha256", s != null && s.length > 0 ? certSha256(s[0]) : "");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("INFO_FAILED", e);
        }
    }

    @PluginMethod
    public void download(PluginCall call) {
        final String url = call.getString("url");
        final String sha256 = call.getString("sha256", "");
        final long size = call.getLong("size", 0L);
        if (url == null || !url.startsWith("https://")) {
            call.reject("INVALID_URL");
            return;
        }
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                File dir = new File(getContext().getExternalFilesDir(null), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("mkdir failed");
                File out = new File(dir, "update-" + (sha256.length() >= 12 ? sha256.substring(0, 12) : "latest") + ".apk");
                long existing = out.exists() ? out.length() : 0;
                if (size > 0 && existing == size) {
                    JSObject ret = new JSObject();
                    ret.put("path", out.getAbsolutePath());
                    call.resolve(ret);
                    return;
                }
                if (size > 0 && existing > size) {
                    //noinspection ResultOfMethodCallIgnored
                    out.delete();
                    existing = 0;
                }
                conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(30000);
                if (existing > 0) conn.setRequestProperty("Range", "bytes=" + existing + "-");
                int code = conn.getResponseCode();
                boolean append = code == 206;
                if (code == 200) existing = 0; // server ignored the range: restart
                else if (code != 206) throw new Exception("HTTP " + code);
                long total = size > 0 ? size : existing + conn.getContentLengthLong();
                long loaded = existing;
                long lastEmit = 0;
                try (InputStream in = conn.getInputStream(); FileOutputStream fos = new FileOutputStream(out, append)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        fos.write(buf, 0, n);
                        loaded += n;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit > 250) {
                            lastEmit = now;
                            JSObject p = new JSObject();
                            p.put("loaded", loaded);
                            p.put("total", total);
                            notifyListeners("progress", p);
                        }
                    }
                }
                JSObject ret = new JSObject();
                ret.put("path", out.getAbsolutePath());
                call.resolve(ret);
            } catch (Exception e) {
                // partial file is kept so the next attempt resumes where it stopped
                call.reject("DOWNLOAD_FAILED", e);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void verify(PluginCall call) {
        String path = call.getString("path");
        String expectedSha = call.getString("sha256", "");
        String expectedSigner = call.getString("signerSha256", "");
        JSObject ret = new JSObject();
        try {
            File f = new File(path);
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (FileInputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) != -1) md.update(buf, 0, n);
            }
            if (!hex(md.digest()).equalsIgnoreCase(expectedSha)) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
                ret.put("ok", false);
                ret.put("reason", "sha256");
                call.resolve(ret);
                return;
            }
            PackageManager pm = getContext().getPackageManager();
            int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
            PackageInfo archive = pm.getPackageArchiveInfo(path, flags);
            if (archive == null || !getContext().getPackageName().equals(archive.packageName)) {
                ret.put("ok", false);
                ret.put("reason", "package");
                call.resolve(ret);
                return;
            }
            PackageInfo installed = installedInfo();
            Signature[] a = signers(archive);
            Signature[] i = signers(installed);
            String archiveFp = a != null && a.length > 0 ? certSha256(a[0]) : "";
            String installedFp = i != null && i.length > 0 ? certSha256(i[0]) : "";
            if (archiveFp.isEmpty() || !archiveFp.equals(installedFp) || !norm(archiveFp).equals(norm(expectedSigner))) {
                //noinspection ResultOfMethodCallIgnored
                f.delete();
                ret.put("ok", false);
                ret.put("reason", "signer");
                call.resolve(ret);
                return;
            }
            if (PackageInfoCompat.getLongVersionCode(archive) <= PackageInfoCompat.getLongVersionCode(installed)) {
                ret.put("ok", false);
                ret.put("reason", "downgrade");
                call.resolve(ret);
                return;
            }
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("VERIFY_FAILED", e);
        }
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("allowed", Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(ret);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        try {
            File f = new File(call.getString("path"));
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("INSTALL_FAILED", e);
        }
    }
}
