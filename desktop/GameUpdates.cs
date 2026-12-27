using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Sanguo;

// Files are addressed by digest only. A remote resource name is never used as a disk path.
internal sealed class GameUpdates
{
    private record Asset(string hash, int size);
    private record Bundle(string app, string version, int build, Dictionary<string, Asset> files,
        string? key, int schema, int minShell, bool required, string? notes, Asset? windows);
    private record Envelope(byte[] payload, byte[] signature);
    private readonly Bundle bundled;
    private readonly string folder;
    private readonly HttpClient client;
    private readonly Action<object> notify;
    private readonly Action reload;
    private readonly Action restart;
    private readonly Action ready;
    private readonly Func<string, Stream?> embedded;
    private Bundle active;
    private Bundle? candidate, trial;
    private byte[]? manifest;
    private Uri? source;
    private Asset[] needed = [];
    private bool busy, staged;
    private bool Full => candidate!.minShell > bundled.build;
    private string Pointer => Path.Combine(folder, "current.json");
    private string Blob(Asset asset) => Path.Combine(folder, asset.hash + ".bin");

    internal GameUpdates(string path, Func<string,Stream?> assets, Action<object> notify,
        Action reload, Action restart, Action ready, HttpClient? transport = null)
    {
        folder = path;
        embedded = assets;
        this.notify = notify;
        this.reload = reload;
        this.restart = restart;
        this.ready = ready;
        client = transport ?? new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false });
        using var file = embedded("assets/_host.json")!;
        active = bundled = JsonSerializer.Deserialize<Bundle>(file)!;
    }

    internal async Task LoadAsync()
    {
        if (!File.Exists(Pointer)) return;
        try {
            active = await Task.Run(() => {
                var saved = Verify(File.ReadAllBytes(Pointer));
                if (saved.build <= bundled.build || saved.minShell > bundled.build) return bundled;
                return Changes(saved).All(Valid) ? saved : bundled;
            });
        } catch { active = bundled; }
    }

    internal Stream? Open(string path)
    {
        var current = trial ?? active;
        if (current == bundled || path == "assets/_host.json") return embedded(path);
        if (!current.files.TryGetValue(path, out var asset)) return null;
        if (Embedded(path,asset)) return embedded(path);
        try { return File.OpenRead(Blob(asset)); } catch (IOException) { return null; }
    }

    private bool Embedded(string path, Asset a) => bundled.files.GetValueOrDefault(path) == a;
    private IEnumerable<Asset> Changes(Bundle b) => b.files.Where(p => !Embedded(p.Key,p.Value))
        .Select(p => p.Value).DistinctBy(a => a.hash);
    private bool Valid(Asset a)
    {
        var file = new FileInfo(Blob(a));
        if (!file.Exists || file.Length != a.size) return false;
        using var stream = file.OpenRead();
        return Convert.ToHexStringLower(SHA256.HashData(stream)) == a.hash;
    }
    private Bundle Verify(byte[] bytes)
    {
        var e = JsonSerializer.Deserialize<Envelope>(bytes)!;
        using var rsa = RSA.Create();
        rsa.ImportSubjectPublicKeyInfo(Convert.FromBase64String(bundled.key!), out _);
        if (!rsa.VerifyData(e.payload, e.signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1))
            throw new InvalidDataException();
        var b = JsonSerializer.Deserialize<Bundle>(e.payload)!;
        if (b.app != bundled.app || b.schema != 1 || b.minShell < 1 || b.minShell > b.build ||
            !Regex.IsMatch(b.version, @"^[1-9]\d{0,2}\.\d{1,3}\.\d{1,3}$") ||
            b.version.Split('.').Aggregate(0, (s,n) => s*1000+int.Parse(n)) != b.build ||
            !b.files.ContainsKey("index.html") || b.files.Count > 6000 ||
            b.files.Keys.Any(p => p != "index.html" && (!p.StartsWith("assets/") || p.Contains(".."))) ||
            b.files.Values.Sum(a => (long)a.size) > 512L*1024*1024 ||
            b.files.Values.Append(b.windows).Any(a => a != null &&
                (a.size < 0 || a.size > 256*1024*1024 || !Regex.IsMatch(a.hash, @"\A[0-9a-f]{64}\z"))))
            throw new InvalidDataException();
        return b;
    }

    private async Task Fetch(string name, Stream destination, int limit, Action<int>? progress = null)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(progress == null ? 12 : 120));
        using var res = await client.GetAsync(new Uri(source!,name), HttpCompletionOption.ResponseHeadersRead,timeout.Token);
        res.EnsureSuccessStatusCode();
        using var input = await res.Content.ReadAsStreamAsync(timeout.Token);
        var buffer = new byte[65536];
        int n, total = 0;
        while ((n = await input.ReadAsync(buffer,timeout.Token)) > 0) {
            if ((total += n) > limit) throw new InvalidDataException();
            await destination.WriteAsync(buffer.AsMemory(0,n),timeout.Token);
            progress?.Invoke(n);
        }
    }

    private async Task Check(string address)
    {
        candidate = null;
        staged = false;
        source = new Uri(address);
        if (source.Scheme != "https" || source.UserInfo != "" || source.Query != "" || source.Fragment != ""
            || !address.EndsWith('/')) throw new InvalidDataException();
        using var data = new MemoryStream();
        await Fetch("latest.json", data, 1048576);
        manifest = data.ToArray();
        var b = Verify(manifest);
        if (b.build <= active.build) { notify(new { type = "current" }); return; }
        candidate = b;
        if (Full && b.windows == null) throw new InvalidDataException();
        needed = await Task.Run(() => (Full ? new[] { b.windows! } : Changes(b)).Where(a => !Valid(a)).ToArray());
        notify(new { type = "available", b.version, b.required, b.notes, full = Full, size = needed.Sum(a => a.size) });
    }

    private async Task Download()
    {
        if (candidate == null) throw new InvalidDataException();
        Directory.CreateDirectory(folder);
        int done = 0, total = Math.Max(1,needed.Sum(a => a.size)), last = -1;
        foreach (var asset in needed) {
            if (await Task.Run(() => Valid(asset))) continue;
            var path = Blob(asset);
            var temp = path + ".part";
            try {
                using (var stream = File.Create(temp)) {
                    await Fetch("files/" + asset.hash + ".bin",stream,asset.size,n => {
                        done += n;
                        int percent = (int)(100L*done/total);
                        if (percent != last) notify(new { type = "progress", percent = last = percent });
                    });
                    stream.Position = 0;
                    if (stream.Length != asset.size || Convert.ToHexStringLower(await SHA256.HashDataAsync(stream)) != asset.hash)
                        throw new InvalidDataException();
                }
                File.Move(temp,path,true);
            } finally { File.Delete(temp); }
        }
        staged = true;
        notify(new { type = "staged" });
    }

    private async Task Apply()
    {
        if (!staged || candidate == null) throw new InvalidDataException();
        if (Full) {
            var asset = candidate.windows!;
            var exe = Environment.ProcessPath!;
            var next = exe + "." + Guid.NewGuid().ToString("N") + ".new";
            var backup = exe + ".previous";
            try {
                await Task.Run(() => File.Copy(Blob(asset),next));
                using (var stream = File.OpenRead(next))
                    if (Convert.ToHexStringLower(await SHA256.HashDataAsync(stream)) != asset.hash) throw new InvalidDataException();
                File.Move(exe,backup,true);
                try {
                    File.Move(next,exe);
                    Process.Start(new ProcessStartInfo(exe) { UseShellExecute = false,
                        ArgumentList = { "--after-update", Environment.ProcessId.ToString() } });
                } catch { File.Move(backup,exe,true); throw; }
                restart();
            } finally { File.Delete(next); }
            return;
        }
        var installing = candidate;
        if (!await Task.Run(() => Changes(installing).All(Valid))) throw new InvalidDataException();
        trial = installing;
        reload();
        _ = Watch(installing);
    }

    private async Task Watch(Bundle installing)
    {
        await Task.Delay(TimeSpan.FromSeconds(20));
        if (trial != installing) return;
        trial = null;
        reload();
    }
    private void Confirm(string version)
    {
        if (version != (trial ?? active).version) return;
        if (trial != null) {
            try {
                File.WriteAllBytes(Pointer+".part",manifest!);
                File.Move(Pointer+".part",Pointer,true);
            } catch { trial = null; reload(); return; }
            active = trial;
            trial = null;
            staged = false;
            candidate = null;
        }
        ready();
        notify(new { type = "confirmed" });
    }

    internal async Task Command(string message)
    {
        if (message.StartsWith("ready ")) { Confirm(message[6..]); return; }
        if (busy || trial != null) return;
        busy = true;
        try {
            if (message.StartsWith("check ")) await Check(message[6..]);
            else if (message == "download") await Download();
            else if (message == "apply") await Apply();
        } catch (Exception ex) {
            notify(new { type = "error", message = ex is InvalidDataException or JsonException or FormatException
                ? "更新文件未通过验证，请联系发布者检查文件。" :
                message.StartsWith("check ") ? "无法连接更新服务，请检查网络和地址。" : "更新未完成，请检查网络、磁盘空间和写入权限。" });
        } finally { busy = false; }
    }
}
