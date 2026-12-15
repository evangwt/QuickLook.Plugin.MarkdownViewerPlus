using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using QuickLook.Common.Helpers;
using QuickLook.Plugin.MarkdownViewerPlus.Core;
using QuickLook.Plugin.MarkdownViewerPlus.Memory;

namespace QuickLook.Plugin.MarkdownViewerPlus.UI;

public partial class MarkdownPanel : UserControl, IDisposable
{
    private const string Origin = "https://markdown.quicklook.invalid";
    private string _page;
    private string _directory;
    private byte[] _source;
    private bool _disposed;

    public MarkdownPanel()
    {
        InitializeComponent();
        WebView.CreationProperties = new CoreWebView2CreationProperties
        {
            UserDataFolder = Path.Combine(SettingHelper.LocalDataPath, "MarkdownViewerPlus_Data")
        };
    }

    public void PreviewMarkdown(string path)
    {
        // The host may call View before the panel has entered the WPF message loop.
        Dispatcher.InvokeAsync(() => LoadPreviewAsync(path));
    }

    private async Task LoadPreviewAsync(string path)
    {
        if (_disposed) return;
        try
        {
            _directory = Path.GetDirectoryName(path);
            _page = Origin + "/?" + Path.GetExtension(path).ToLowerInvariant().TrimStart('.');
            var source = await Task.Run(() =>
            {
                using var buffer = new SafeBuffer(path);
                return Encoding.UTF8.GetBytes(buffer.ReadAllAsString());
            });
            if (_disposed) return;
            _source = source;

            await WebView.EnsureCoreWebView2Async();
            if (_disposed) return;
            var core = WebView.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.AreDefaultScriptDialogsEnabled = false;
            core.NewWindowRequested += (_, e) => e.Handled = true;
            core.NavigationStarting += OnNavigation;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += OnRequest;
            core.Navigate(_page);
        }
        catch (Exception ex)
        {
            if (_disposed) return;
            Debug.WriteLine(ex);
            Content = new TextBlock
            {
                Text = ex is FileTooLargeException ? ex.Message
                    : ex is WebView2RuntimeNotFoundException ? "请安装 Microsoft Edge WebView2 运行时。"
                    : "无法预览文件。\n" + ex.Message,
                TextWrapping = TextWrapping.Wrap,
                Margin = new Thickness(24)
            };
        }
    }

    private void OnNavigation(object sender, CoreWebView2NavigationStartingEventArgs e)
    {
        if (e.Uri == _page || e.Uri.StartsWith(_page + "#", StringComparison.Ordinal)) return;
        e.Cancel = true;
        if (e.IsUserInitiated && Uri.TryCreate(e.Uri, UriKind.Absolute, out var link)
            && (link.Scheme == "https" || link.Scheme == "http") && link.GetLeftPart(UriPartial.Authority) != Origin)
        {
            try { Process.Start(new ProcessStartInfo(link.AbsoluteUri) { UseShellExecute = true }); }
            catch (Exception ex) { Debug.WriteLine(ex); }
        }
    }

    private void OnRequest(object sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        if (_disposed) return;
        Stream stream = null;
        string mime = null;
        try
        {
            var uri = new Uri(e.Request.Uri);
            if (uri.GetLeftPart(UriPartial.Authority) == Origin && e.Request.Method == "GET")
            {
                var path = uri.AbsolutePath;
                if (e.ResourceContext == CoreWebView2WebResourceContext.Image)
                {
                    stream = ResourceLoader.OpenImage(_directory, Uri.UnescapeDataString(path.Substring(1)), out mime);
                }
                else if (path == "/source")
                {
                    stream = new MemoryStream(_source, writable: false);
                    mime = "text/plain; charset=utf-8";
                }
                else
                {
                    stream = ResourceLoader.Open(path == "/" ? "/templates/preview.html" : path, out mime);
                }
            }
        }
        catch (Exception ex) { Debug.WriteLine(ex); }

        var environment = WebView.CoreWebView2.Environment;
        e.Response = stream == null
            ? environment.CreateWebResourceResponse(null, 404, "Not Found", "")
            : environment.CreateWebResourceResponse(stream, 200, "OK",
                $"Content-Type: {mime}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
    }

    public void Dispose()
    {
        if (_disposed) return;
        _disposed = true;
        WebView.Dispose();
        _source = null;
    }
}
