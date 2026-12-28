package com.thelakhata.app;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.plugin.WebView;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "LiveUpdate")
public class LiveUpdatePlugin extends Plugin {

    private static final String PREFS = "StallSathiLiveUpdate";
    private static final String KEY_APK_BUILD = "apk_build";
    private static final String KEY_ACTIVE_BUILD = "active_build";
    private static final String KEY_ACTIVE_VERSION = "active_version";
    private static final int MAX_ZIP_BYTES = 15 * 1024 * 1024; // 15 MB safety limit
    private static final int MAX_UNZIPPED_BYTES = 30 * 1024 * 1024; // 30 MB safety limit
    private static final int MAX_REDIRECTS = 5;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private long getApkBuild() {
        try {
            PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return info.getLongVersionCode();
            }
            return info.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return 0;
        }
    }

    private String getApkVersion() {
        try {
            PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            return info.versionName != null ? info.versionName : "0.0.0";
        } catch (PackageManager.NameNotFoundException e) {
            return "0.0.0";
        }
    }

    private boolean isAllowedUrl(String url) {
        return url != null && (
            url.startsWith("https://github.com/") ||
            url.startsWith("https://objects.githubusercontent.com/") ||
            url.startsWith("https://release-assets.githubusercontent.com/")
        );
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        long apkBuild = getApkBuild();
        String apkVersion = getApkVersion();
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
        long savedForApk = prefs.getLong(KEY_APK_BUILD, -1);
        long activeBuild = 0;
        String activeVersion = apkVersion;

        SharedPreferences webPrefs = getContext().getSharedPreferences(
            WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
        String serverPath = webPrefs.getString(WebView.CAP_SERVER_PATH, "");

        if (savedForApk == apkBuild && serverPath != null && !serverPath.isEmpty() && new File(serverPath, "index.html").exists()) {
            activeBuild = prefs.getLong(KEY_ACTIVE_BUILD, 0);
            activeVersion = prefs.getString(KEY_ACTIVE_VERSION, apkVersion);
        }

        JSObject ret = new JSObject();
        ret.put("apkBuild", apkBuild);
        ret.put("apkVersion", apkVersion);
        ret.put("activeBuild", activeBuild);
        ret.put("activeVersion", activeVersion);
        ret.put("effectiveBuild", Math.max(apkBuild, activeBuild));
        call.resolve(ret);
    }

    @PluginMethod
    public void applyUpdate(PluginCall call) {
        String urlStr = call.getString("url", "");
        long parsedBuild = 0L;
        Object rawBuild = call.getData().opt("build");
        if (rawBuild instanceof Number) {
            parsedBuild = ((Number) rawBuild).longValue();
        } else if (rawBuild instanceof String) {
            try {
                parsedBuild = Long.parseLong(((String) rawBuild).trim());
            } catch (NumberFormatException ignored) {}
        }
        final long build = parsedBuild;
        String version = call.getString("version", "");

        if (!isAllowedUrl(urlStr)) {
            call.reject("Invalid update URL.");
            return;
        }
        if (build <= 0) {
            call.reject("Invalid build number.");
            return;
        }

        executor.execute(() -> {
            File filesDir = getContext().getFilesDir();
            File tmpZip = new File(filesDir, "live_update_tmp.zip");
            File stagingDir = new File(filesDir, "live_update_staging");
            File rootDir = new File(filesDir, "live_update");
            File targetDir = new File(rootDir, String.valueOf(build));

            try {
                downloadFile(urlStr, tmpZip);
                deleteRecursive(stagingDir);
                if (!stagingDir.mkdirs()) {
                    throw new IOException("Could not create staging folder.");
                }

                unzipSafely(tmpZip, stagingDir);
                tmpZip.delete();

                File indexFile = new File(stagingDir, "index.html");
                if (!indexFile.exists()) {
                    throw new IOException("Update package is missing index.html.");
                }

                if (!rootDir.exists() && !rootDir.mkdirs()) {
                    throw new IOException("Could not create update folder.");
                }
                deleteRecursive(targetDir);
                if (!stagingDir.renameTo(targetDir)) {
                    throw new IOException("Could not activate update.");
                }

                // Clean up older live update bundles
                File[] children = rootDir.listFiles();
                if (children != null) {
                    for (File child : children) {
                        if (!child.getName().equals(String.valueOf(build))) {
                            deleteRecursive(child);
                        }
                    }
                }

                String finalPath = targetDir.getAbsolutePath();
                long apkBuild = getApkBuild();

                SharedPreferences webPrefs = getContext().getSharedPreferences(
                    WebView.WEBVIEW_PREFS_NAME, Activity.MODE_PRIVATE);
                webPrefs.edit()
                    .putString(WebView.CAP_SERVER_PATH, finalPath)
                    .commit();

                SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Activity.MODE_PRIVATE);
                prefs.edit()
                    .putLong(KEY_APK_BUILD, apkBuild)
                    .putLong(KEY_ACTIVE_BUILD, build)
                    .putString(KEY_ACTIVE_VERSION, version)
                    .commit();

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("build", build);
                ret.put("version", version);
                call.resolve(ret);

                getActivity().runOnUiThread(() -> getBridge().setServerBasePath(finalPath));
            } catch (Exception e) {
                tmpZip.delete();
                deleteRecursive(stagingDir);
                call.reject("Update failed: " + (e.getMessage() != null ? e.getMessage() : "unknown error"));
            }
        });
    }

    private void downloadFile(String initialUrl, File outFile) throws IOException {
        String currentUrl = initialUrl;
        HttpURLConnection conn = null;
        boolean ok = false;

        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            if (!isAllowedUrl(currentUrl)) {
                throw new IOException("Redirected to a disallowed host.");
            }
            conn = (HttpURLConnection) new URL(currentUrl).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("User-Agent", "StallSathi-Updater");

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) {
                    throw new IOException("Invalid redirect.");
                }
                currentUrl = new URL(new URL(currentUrl), loc).toString();
                continue;
            }
            if (code != HttpURLConnection.HTTP_OK) {
                conn.disconnect();
                throw new IOException("Download failed (HTTP " + code + ").");
            }
            ok = true;
            break;
        }

        if (!ok || conn == null) {
            throw new IOException("Too many redirects.");
        }

        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             FileOutputStream out = new FileOutputStream(outFile)) {
            byte[] buf = new byte[8192];
            int total = 0;
            int n;
            while ((n = in.read(buf)) != -1) {
                total += n;
                if (total > MAX_ZIP_BYTES) {
                    throw new IOException("Update file is too large.");
                }
                out.write(buf, 0, n);
            }
        } finally {
            conn.disconnect();
        }
    }

    private void unzipSafely(File zipFile, File destDir) throws IOException {
        String canonicalDest = destDir.getCanonicalPath() + File.separator;
        int totalUnzipped = 0;
        byte[] buf = new byte[8192];

        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                File outFile = new File(destDir, entry.getName());
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalDest)) {
                    throw new IOException("Unsafe file path in update zip.");
                }

                if (entry.isDirectory()) {
                    if (!outFile.exists() && !outFile.mkdirs()) {
                        throw new IOException("Could not create folder: " + entry.getName());
                    }
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new IOException("Could not create folder for: " + entry.getName());
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int n;
                        while ((n = zis.read(buf)) != -1) {
                            totalUnzipped += n;
                            if (totalUnzipped > MAX_UNZIPPED_BYTES) {
                                throw new IOException("Update contents are too large.");
                            }
                            fos.write(buf, 0, n);
                        }
                    }
                }
                zis.closeEntry();
            }
        }
    }

    private void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursive(child);
                }
            }
        }
        file.delete();
    }
}
