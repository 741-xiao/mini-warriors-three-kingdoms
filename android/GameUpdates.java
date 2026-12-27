package cn.sanjiang.juntuan;

import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.AtomicFile;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

public final class GameUpdates {
    private final GameActivity owner;
    private final WebView view;
    private final File dir;
    private final AtomicFile pointer;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private JSONObject base, candidate;
    private volatile JSONObject active, trial;
    private URL source;
    private byte[] manifest;
    private final List<JSONObject> needed = new ArrayList<>();
    private boolean full, staged;
    private long total, done;
    private int progress;

    GameUpdates(GameActivity owner, WebView view) {
        this.owner = owner;
        this.view = view;
        dir = new File(owner.getFilesDir(),"updates");
        pointer = new AtomicFile(new File(dir,"current.json"));
    }

    void start(String page) {
        worker.execute(() -> {
            try (InputStream in = owner.getAssets().open("_host.json")) {
                active = base = new JSONObject(new String(read(in,1048576),StandardCharsets.UTF_8));
                if (pointer.getBaseFile().isFile() || new File(dir,"current.json.bak").isFile()) {
                    JSONObject b = verify(pointer.readFully());
                    if (b.getInt("build") > base.getInt("build") && b.getInt("minShell") <= base.getInt("build")
                        && complete(b)) active = b;
                }
            } catch (Exception ignored) { active = base; }
            ui.post(() -> { if (!owner.isDestroyed()) view.loadUrl(page); });
        });
    }

    void close() { worker.shutdownNow(); ui.removeCallbacksAndMessages(null); }

    InputStream open(String name) throws IOException {
        JSONObject current = trial;
        if (current == null) current = active;
        if (current != null && current != base && !name.equals("assets/_host.json")) {
            try {
                JSONObject asset = current.getJSONObject("files").getJSONObject(name);
                if (!embedded(name,asset)) return new FileInputStream(blob(asset));
            } catch (Exception e) { throw new FileNotFoundException(); }
        }
        return owner.getAssets().open(name.startsWith("assets/") ? name.substring(7) : name);
    }

    private boolean embedded(String path, JSONObject asset) throws Exception {
        JSONObject old = base.getJSONObject("files").optJSONObject(path);
        return old != null && old.getString("hash").equals(asset.getString("hash"));
    }
    private File blob(JSONObject a) throws Exception { return new File(dir,a.getString("hash")+".bin"); }

    private List<JSONObject> changes(JSONObject b) throws Exception {
        Map<String,JSONObject> distinct = new LinkedHashMap<>();
        JSONObject files = b.getJSONObject("files");
        for (Iterator<String> it = files.keys(); it.hasNext();) {
            String name = it.next();
            JSONObject a = files.getJSONObject(name);
            if (!embedded(name,a)) distinct.put(a.getString("hash"),a);
        }
        return new ArrayList<>(distinct.values());
    }

    private boolean complete(JSONObject b) throws Exception {
        for (JSONObject a : changes(b)) if (!valid(blob(a),a)) return false;
        return true;
    }

    private boolean valid(File file, JSONObject a) throws Exception {
        if (!file.isFile() || file.length() != a.getLong("size")) return false;
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) != -1;) sha.update(buf,0,n);
        }
        StringBuilder hex = new StringBuilder();
        for (byte v : sha.digest()) hex.append(Integer.toHexString(256 + (v & 255)).substring(1));
        return hex.toString().equals(a.getString("hash"));
    }

    private static byte[] read(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) != -1;) {
            if (out.size() + n > max) throw new IOException();
            out.write(buf,0,n);
        }
        return out.toByteArray();
    }

    private static void validate(JSONObject asset) throws Exception {
        if (!asset.getString("hash").matches("[0-9a-f]{64}") ||
            asset.getLong("size") < 0 || asset.getLong("size") > 256L*1024*1024) throw new SecurityException();
    }

    private JSONObject verify(byte[] bytes) throws Exception {
        JSONObject e = new JSONObject(new String(bytes,StandardCharsets.UTF_8));
        Base64.Decoder decoder = Base64.getDecoder();
        byte[] payload = decoder.decode(e.getString("payload"));
        Signature verifier = Signature.getInstance("SHA256withRSA");
        verifier.initVerify(KeyFactory.getInstance("RSA").generatePublic(
            new X509EncodedKeySpec(decoder.decode(base.getString("key")))));
        verifier.update(payload);
        if (!verifier.verify(decoder.decode(e.getString("signature")))) throw new SecurityException();
        JSONObject b = new JSONObject(new String(payload, StandardCharsets.UTF_8));
        String version = b.getString("version");
        if (!version.matches("[1-9][0-9]{0,2}\\.[0-9]{1,3}\\.[0-9]{1,3}")) throw new SecurityException();
        int code = 0;
        for (String part : version.split("\\.")) code = code*1000 + Integer.parseInt(part);
        if (!base.getString("app").equals(b.getString("app")) || b.getInt("schema") != 1 ||
            b.getInt("build") != code || b.getInt("minShell") < 1 || b.getInt("minShell") > code)
            throw new SecurityException();
        JSONObject files = b.getJSONObject("files");
        if (!files.has("index.html") || files.length() > 6000) throw new SecurityException();
        long size = 0;
        for (Iterator<String> it = files.keys(); it.hasNext();) {
            String path = it.next();
            if (!path.equals("index.html") && (!path.startsWith("assets/") || path.contains("..")))
                throw new SecurityException();
            JSONObject a = files.getJSONObject(path);
            validate(a);
            size += a.getLong("size");
        }
        if (size > 512L*1024*1024) throw new SecurityException();
        if (b.has("android")) validate(b.getJSONObject("android"));
        return b;
    }

    private HttpsURLConnection fetch(String name) throws Exception {
        HttpsURLConnection conn = (HttpsURLConnection)new URL(source,name).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(15000);
        conn.setRequestProperty("Accept-Encoding","identity");
        if (conn.getResponseCode() != 200) {
            conn.disconnect();
            throw new IOException();
        }
        return conn;
    }

    private void post(JSONObject message) {
        String json = JSONObject.quote(message.toString()).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
        ui.post(() -> {
            if (!owner.isDestroyed()) view.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('gameupdate',{detail:JSON.parse(" + json + ")}))",null);
        });
    }
    private void event(String type) throws Exception { post(new JSONObject().put("type",type)); }
    private void error(String text) {
        try { post(new JSONObject().put("type","error").put("message",text)); } catch (Exception ignored) {}
    }

    private void check(String url) throws Exception {
        staged = false;
        candidate = null;
        source = new URL(url);
        if (!"https".equals(source.getProtocol()) || source.getUserInfo() != null || source.getQuery() != null
            || source.getRef() != null || !url.endsWith("/")) throw new SecurityException();
        HttpsURLConnection conn = fetch("latest.json");
        try (InputStream in = conn.getInputStream()) { manifest = read(in,1048576); }
        finally { conn.disconnect(); }
        JSONObject b = verify(manifest);
        if (b.getInt("build") <= active.getInt("build")) { event("current"); return; }
        full = b.getInt("minShell") > base.getInt("build");
        total = 0;
        needed.clear();
        for (JSONObject asset : full ? Collections.singletonList(b.getJSONObject("android")) : changes(b)) {
            if (!valid(blob(asset),asset)) {
                total += asset.getLong("size");
                needed.add(asset);
            }
        }
        candidate = b;
        post(new JSONObject().put("type","available").put("version",b.getString("version"))
            .put("required",b.getBoolean("required")).put("notes",b.getString("notes"))
            .put("full",full).put("size",total));
    }

    private void download() throws Exception {
        if (candidate == null) throw new SecurityException();
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException();
        done = 0;
        progress = -1;
        for (JSONObject asset : needed) {
            File file = blob(asset);
            if (valid(file,asset)) continue;
            File temp = new File(dir,file.getName()+".part");
            HttpsURLConnection conn = fetch("files/"+file.getName());
            try {
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(temp)) {
                    byte[] buf = new byte[65536];
                    long size = 0;
                    for (int n; (n = in.read(buf)) != -1;) {
                        if (Thread.interrupted()) throw new InterruptedIOException();
                        if ((size += n) > asset.getLong("size")) throw new SecurityException();
                        out.write(buf,0,n);
                        int value = (int)(100*(done += n)/Math.max(total,1));
                        if (value != progress) post(new JSONObject().put("type","progress").put("percent",progress=value));
                    }
                }
                if (!valid(temp,asset)) throw new SecurityException();
                Files.move(temp.toPath(),file.toPath(),StandardCopyOption.REPLACE_EXISTING);
            } finally { conn.disconnect(); temp.delete(); }
        }
        staged = true;
        event("staged");
    }

    private void apply() throws Exception {
        if (!staged || candidate == null) throw new SecurityException();
        if (full) {
            JSONObject apk = candidate.getJSONObject("android");
            if (!valid(blob(apk),apk)) throw new SecurityException();
            if (!owner.getPackageManager().canRequestPackageInstalls()) {
                launch(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+owner.getPackageName())));
                return;
            }
            File target = UpdateProvider.apk(owner);
            Files.copy(blob(apk).toPath(),target.toPath(),StandardCopyOption.REPLACE_EXISTING);
            if (!valid(target,apk)) throw new SecurityException();
            launch(new Intent(Intent.ACTION_VIEW).setDataAndType(UpdateProvider.URI,UpdateProvider.MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            return;
        }
        if (!complete(candidate)) throw new SecurityException();
        final JSONObject installing = candidate;
        trial = installing;
        reload();
        ui.postDelayed(() -> {
            if (!worker.isShutdown()) worker.execute(() -> {
                if (trial == installing) { trial = null; reload(); }
            });
        },20000);
    }

    private void launch(Intent intent) throws Exception {
        event("installer");
        ui.post(() -> {
            try { owner.startActivity(intent); }
            catch (Exception e) { error("无法打开系统安装程序，请检查安装权限。"); }
        });
    }
    private void reload() { ui.post(() -> { if (!owner.isDestroyed()) view.reload(); }); }

    private void confirm(String version) throws Exception {
        if (!(trial != null ? trial : active).getString("version").equals(version)) return;
        if (trial != null) {
            FileOutputStream out = null;
            try {
                out = pointer.startWrite();
                out.write(manifest);
                pointer.finishWrite(out);
            } catch (Exception e) {
                if (out != null) pointer.failWrite(out);
                trial = null;
                reload();
                return;
            }
            active = trial;
            trial = null;
            staged = false;
            candidate = null;
        }
        event("confirmed");
    }

    @JavascriptInterface public void postMessage(String message) {
        if (message == null || message.length() > 1100 || worker.isShutdown()) return;
        worker.execute(() -> {
            try {
                if (message.startsWith("ready ")) confirm(message.substring(6));
                else if (trial == null) {
                    if (message.startsWith("check ")) check(message.substring(6));
                    else if (message.equals("download")) download();
                    else if (message.equals("apply")) apply();
                }
            } catch (IOException e) {
                error(message.startsWith("check ") ? "无法连接更新服务，请检查网络和地址。" : "更新未完成，请检查网络和可用空间。");
            } catch (Exception e) { error("更新文件未通过验证，请联系发布者检查文件。"); }
        });
    }
}
