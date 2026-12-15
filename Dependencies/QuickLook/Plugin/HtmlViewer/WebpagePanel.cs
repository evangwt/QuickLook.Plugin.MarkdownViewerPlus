// Stub for QuickLook.Plugin.HtmlViewer.WebpagePanel

using System;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using System.Windows.Controls;

namespace QuickLook.Plugin.HtmlViewer;

public class WebpagePanel : UserControl
{
    protected WebView2 _webView;
    protected string _fallbackPath;

    public WebpagePanel()
    {
        _webView = new WebView2();
        this.Content = _webView;
    }

    protected virtual void WebView_WebResourceRequested(object sender, CoreWebView2WebResourceRequestedEventArgs args)
    {
    }

    protected void NavigateToUri(Uri uri)
    {
        _webView.CoreWebView2?.Navigate(uri.ToString());
    }

    public void Dispose()
    {
        if (_webView != null)
        {
            _webView.Dispose();
            _webView = null;
        }
    }
}
