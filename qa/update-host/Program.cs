using System.Text.Json;
using System.Security.Cryptography;
using Sanguo;

var folder = Directory.CreateTempSubdirectory("juntuan-feed-").FullName;
using var key = RSA.Create(2048);
using var network = new Feed();
using var client = new HttpClient(network);
var requests = network.Log;
var notices = new List<JsonElement>();
var reloads = new List<bool>();
void Assert(bool test, string reason) { if (!test) throw new Exception(reason); }
JsonElement Last(string type)
{
    var item = notices.Last();
    Assert(item.GetProperty("type").GetString() == type, item.ToString());
    return item;
}
string hash(byte[] data) => Convert.ToHexStringLower(SHA256.HashData(data));
object info(byte[] data) => new { hash = hash(data), size = data.Length };
var common = "same"u8.ToArray();
var old = "old"u8.ToArray();
var next = "new"u8.ToArray();
var bad = "bad"u8.ToArray();
object files(byte[] index) => new Dictionary<string,object> { ["index.html"]=info(index),["assets/a.png"]=info(common) };
var baseMeta = JsonSerializer.SerializeToUtf8Bytes(new {
    app="cn.sanjiang.juntuan",version="1.3.0",build=1003000, key=Convert.ToBase64String(key.ExportSubjectPublicKeyInfo()), files=files(old)
});
Stream? Embedded(string path) => path switch {
    "assets/_host.json" => new MemoryStream(baseMeta), "assets/a.png" => new MemoryStream(common),
    "index.html" => new MemoryStream(old), _ => null
};
GameUpdates Host() => new(folder,Embedded,msg => notices.Add(JsonSerializer.SerializeToElement(msg)),
    () => reloads.Add(true), () => throw new Exception("unexpected restart"), () => {}, client);
var host = Host();
string Index() { using var s = new StreamReader(host.Open("index.html")!); return s.ReadToEnd(); }
void Publish(int patch,byte[] data,bool corrupt = false,bool full = false) {
    byte[] payload = JsonSerializer.SerializeToUtf8Bytes(new { schema=1, app="cn.sanjiang.juntuan", version="1.3."+patch,
        build=1003000+patch, required=true, notes="测试", files=files(data), minShell=full?1003001:1003000, windows=info(data) });
    var signature = key.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
    if (corrupt) signature[2] ^= 1;
    network.Files["/latest.json"] = JsonSerializer.SerializeToUtf8Bytes(new { payload, signature });
    network.Files["/files/"+hash(data)+".bin"] = data;
}
const string check = "check https://updates.invalid/";
try {
    await host.LoadAsync();
    await host.Command(check);
    Last("error");
    Assert(Index()=="old","offline startup");
    Publish(1,next,true);
    await host.Command(check);
    Last("error");
    Publish(1,next);
    await host.Command(check);
    var available = Last("available");
    Assert(available.GetProperty("required").GetBoolean() && available.GetProperty("size").GetInt32()==3,"incremental size");
    network.Files["/files/"+hash(next)+".bin"]=bad;
    await host.Command("download");
    Last("error");
    Assert(Index()=="old","damaged update replaced game");
    Publish(1,next);
    await host.Command("download");
    Last("staged");
    Assert(Index()=="old","early activation");
    await host.Command("apply");
    Assert(Index()=="new" && reloads.Count==1,"trial");
    var trialHost=host;
    host=Host();
    await host.LoadAsync();
    Assert(Index()=="old","interrupted trial was committed");
    host=trialHost;
    await host.Command("ready 1.3.1");
    Last("confirmed");
    host=Host();
    await host.LoadAsync();
    Assert(Index()=="new","offline re-open");
    Assert(!requests.Any(r=>r.Contains(hash(common))),"downloaded identical resource");
    await host.Command(check);
    Last("current");
    Publish(2,bad,false,true);
    await host.Command(check);
    Assert(Last("available").GetProperty("full").GetBoolean(),"minimum shell");
    Publish(2,bad);
    await host.Command(check);
    await host.Command("download");
    await host.Command("apply");
    Assert(Index()=="bad","trial version did not start");
    Console.WriteLine("Checking startup timeout and fallback…");
    await Task.Delay(21000);
    Assert(Index()=="new","timeout did not restore previous version");
    Console.WriteLine("Windows host passed offline, signature, hash, delta, atomic switch, persistence, shell selection and timeout tests");
} finally { Directory.Delete(folder,true); }

sealed class Feed : HttpMessageHandler {
    public Dictionary<string,byte[]> Files = new();
    public List<string> Log = new();
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token) {
        var name = request.RequestUri!.AbsolutePath;
        Log.Add(name);
        if (!Files.TryGetValue(name,out var bytes)) throw new HttpRequestException();
        return Task.FromResult(new HttpResponseMessage { Content = new ByteArrayContent(bytes) });
    }
}
