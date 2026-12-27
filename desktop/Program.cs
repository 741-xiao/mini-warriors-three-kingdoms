using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Sanguo;

internal static class Program
{
    internal const string Title = "三国小军团";

    [STAThread]
    private static void Main(string[] args)
    {
        if (args is ["--after-update", var old] && int.TryParse(old, out int pid)) {
            try { using var previous = System.Diagnostics.Process.GetProcessById(pid); previous.WaitForExit(10000); }
            catch (ArgumentException) { /* already closed */ }
        }
        ApplicationConfiguration.Initialize();
        // An isolated WebView2 profile (for example, in QA) has its own save and window.
        var profile = Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER");
        string instanceName = @"Local\Sanjiang.Juntuan.Desktop";
        if (!string.IsNullOrEmpty(profile))
            instanceName += "." + Path.GetFullPath(profile).Replace('\\', '/').ToUpperInvariant();
        using var instance = new Mutex(true, instanceName, out bool first);
        if (!first)
        {
            var existing = FindWindow(null, Title);
            if (IsIconic(existing)) ShowWindow(existing, 9); // SW_RESTORE
            SetForegroundWindow(existing);
            return;
        }

        Application.Run(new GameWindow());
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern nint FindWindow(string? className, string windowName);
    [DllImport("user32.dll")]
    private static extern bool IsIconic(nint window);
    [DllImport("user32.dll")]
    private static extern bool ShowWindow(nint window, int command);
    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(nint window);
}

internal sealed class GameWindow : Form
{
    private const string StartPage = "https://desktop.juntuan.invalid/index.html";
    private readonly WebView2 game = new() { Dock = DockStyle.Fill, AllowExternalDrop = false };
    private readonly Label loading = new()
    {
        Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter,
        Text = "三国小军团　·　正在载入…", ForeColor = Color.FromArgb(229, 190, 110),
    };
    private readonly Dictionary<string, string> resources = typeof(GameWindow).Assembly
        .GetManifestResourceNames()
        .Where(name => name.StartsWith("web/", StringComparison.Ordinal))
        .ToDictionary(name => name[3..].Replace('\\', '/'), StringComparer.Ordinal);
    private GameUpdates? updates;
    private Stream? Embedded(string path) => resources.TryGetValue("/" + path, out var name)
        ? typeof(GameWindow).Assembly.GetManifestResourceStream(name) : null;
    private Rectangle windowBounds;
    private FormWindowState windowState;

    internal GameWindow()
    {
        Text = Program.Title;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = game.DefaultBackgroundColor = Color.FromArgb(22, 18, 16);
        StartPosition = FormStartPosition.CenterScreen;
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        var scale = Math.Min(DeviceDpi / 96.0, Math.Min(area.Width / 1400.0, area.Height / 840.0));
        ClientSize = new Size((int)(1280 * scale), (int)(720 * scale));
        MinimumSize = SizeFromClientSize(new Size((int)(840 * scale), (int)(470 * scale)));
        Controls.Add(loading);
        Controls.Add(game);
    }

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(nint hwnd, int attribute, ref int value, int size);

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));
        try
        {
            string data = Path.Combine(Environment.GetFolderPath(
                Environment.SpecialFolder.LocalApplicationData), "Sanjiang", "Juntuan", "WebView2");
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: data);
            if (IsDisposed) return;
            await game.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            var core = game.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.Settings.IsPinchZoomEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.NewWindowRequested += (_, args) => args.Handled = true;
            core.NavigationStarting += (_, args) => args.Cancel = args.Uri != StartPage;
            core.AddWebResourceRequestedFilter("https://desktop.juntuan.invalid/*",
                CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
            var profile = Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER");
            updates = new GameUpdates(Path.Combine(string.IsNullOrEmpty(profile) ? data : profile, "GameUpdates"),
                Embedded,
                msg => { if (!IsDisposed) core.PostWebMessageAsJson(System.Text.Json.JsonSerializer.Serialize(msg)); },
                () => { if (!IsDisposed) core.Reload(); }, Close, () => { loading.Hide(); game.Focus(); });
            await updates.LoadAsync();
            if (IsDisposed) return;
            core.WebResourceRequested += ServeResource;
            core.WebMessageReceived += (_, args) =>
            {
                if (args.Source != StartPage) return;
                var message = args.TryGetWebMessageAsString();
                if (message.StartsWith("update:", StringComparison.Ordinal)) {
                    _ = updates.Command(message[7..]);
                    return;
                }
                switch (args.WebMessageAsJson)
                {
                    case "\"fullscreen\"":
                        ToggleFullscreen();
                        break;
                }
            };
            core.Navigate(StartPage);
            await Task.Delay(TimeSpan.FromSeconds(20));
            if (!IsDisposed && loading.Visible)
                loading.Text = "游戏资源未能载入，请关闭窗口后重新打开。";
        }
        catch (Exception error)
        {
            if (IsDisposed) return;
            var message = error is WebView2RuntimeNotFoundException
                ? "请先安装 Microsoft Edge WebView2 运行时，再打开游戏。"
                : $"游戏启动失败。\n{error.Message}";
            MessageBox.Show(this, message, Program.Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }

    // Only bundled files or the signed file map of the selected release are visible.
    private void ServeResource(object? sender, CoreWebView2WebResourceRequestedEventArgs args)
    {
        var path = Uri.UnescapeDataString(new Uri(args.Request.Uri).AbsolutePath);
        var stream = updates?.Open(path.TrimStart('/'));
        var environment = game.CoreWebView2.Environment;
        if (stream is null)
        {
            args.Response = environment.CreateWebResourceResponse(null, 404, "Not Found", "");
            return;
        }
        string mime = Path.GetExtension(path) switch
        {
            ".html" => "text/html; charset=utf-8",
            ".js" => "text/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".json" => "application/json",
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".svg" => "image/svg+xml",
            ".webp" => "image/webp",
            _ => "application/octet-stream",
        };
        // WebView2 reads the stream asynchronously after the callback returns.
        args.Response = environment.CreateWebResourceResponse(stream, 200, "OK",
            $"Content-Type: {mime}\r\nCache-Control: no-store");
    }

    private void ToggleFullscreen()
    {
        bool enter = FormBorderStyle != FormBorderStyle.None;
        if (enter)
        {
            var screen = Screen.FromControl(this);
            windowState = WindowState;
            windowBounds = windowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen.Bounds;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = windowBounds;
            WindowState = windowState;
        }
        game.Focus();
        game.CoreWebView2.PostWebMessageAsString(enter ? "fullscreen" : "windowed");
    }
}
