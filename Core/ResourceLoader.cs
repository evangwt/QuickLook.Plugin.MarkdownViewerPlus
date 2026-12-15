using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;

namespace QuickLook.Plugin.MarkdownViewerPlus.Core;

internal static class ResourceLoader
{
    private const string Prefix = "QuickLook.Plugin.MarkdownViewerPlus.Resources.";
    private static readonly Assembly Assembly = typeof(ResourceLoader).Assembly;
    private static readonly Dictionary<string, string> Names = Assembly.GetManifestResourceNames()
        .Where(name => name.StartsWith(Prefix, StringComparison.Ordinal))
        .ToDictionary(name => "/" + name.Substring(Prefix.Length).Replace('\\', '/'));

    public static Stream Open(string path, out string mime)
    {
        mime = Path.GetExtension(path) switch
        {
            ".html" => "text/html; charset=utf-8",
            ".js" => "text/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".wasm" => "application/wasm",
            _ => null
        };
        return mime != null && Names.TryGetValue(path, out var name)
            ? Assembly.GetManifestResourceStream(name) : null;
    }

    public static Stream OpenImage(string directory, string relativePath, out string mime)
    {
        mime = Path.GetExtension(relativePath).ToLowerInvariant() switch
        {
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".gif" => "image/gif",
            ".svg" => "image/svg+xml",
            ".ico" => "image/x-icon",
            ".webp" => "image/webp",
            ".bmp" => "image/bmp",
            ".avif" => "image/avif",
            _ => null
        };
        if (mime == null || string.IsNullOrEmpty(directory)) return null;

        // Only walk ordinary children of the document directory, including nested folders.
        var path = directory;
        foreach (var part in relativePath.Split('/', '\\'))
        {
            if (part.Length == 0 || part.EndsWith(".") || part.EndsWith(" ")
                || part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0) return null;
            path = Path.Combine(path, part);
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) return null;
        }
        return new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
    }
}
