using QuickLook.Common.Plugin;
using System;
using System.IO;
using System.Linq;
using System.Windows;

namespace QuickLook.Plugin.MarkdownViewerPlus;

public sealed class Plugin : IViewer
{
    private static readonly string[] _extensions =
    [
        ".md", ".markdown",
        ".mdx",
        ".mmd", ".mermaid",
        ".mkd", ".mdwn", ".mdown",
        ".mdc",
        ".qmd",
        ".rmd", ".rmarkdown",
        ".apib",
        ".mdtxt", ".mdtext",
    ];

    private UI.MarkdownPanel _panel;

    public int Priority => int.MaxValue;

    public void Init()
    {
    }

    public bool CanHandle(string path)
    {
        if (string.IsNullOrEmpty(path)) return false;
        var extension = Path.GetExtension(path).ToLowerInvariant();
        // Leave Markmap's compound extensions to its dedicated viewer.
        if (extension is ".md" or ".mdown" or ".rmd" or ".markdown"
            && Path.GetFileNameWithoutExtension(path).EndsWith(".mm", StringComparison.OrdinalIgnoreCase))
            return false;
        return _extensions.Contains(extension) && !Directory.Exists(path);
    }

    public void Prepare(string path, ContextObject context)
    {
        context.PreferredSize = new Size(1000, 600);
    }

    public void View(string path, ContextObject context)
    {
        _panel = new UI.MarkdownPanel();
        context.ViewerContent = _panel;
        context.Title = Path.GetFileName(path);
        context.IsBusy = false;
        _panel.PreviewMarkdown(path);
    }

    public void Cleanup()
    {
        _panel?.Dispose();
        _panel = null;
    }
}
