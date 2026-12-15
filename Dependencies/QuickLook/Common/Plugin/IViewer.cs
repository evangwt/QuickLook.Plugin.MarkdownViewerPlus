// Stub for QuickLook.Common.Plugin.IViewer
// This file simulates the QuickLook interface for standalone development.
// In production, this should reference the actual QuickLook.Common assembly.

namespace QuickLook.Common.Plugin;

/// <summary>
/// Interface implemented by every QuickLook.Plugin
/// </summary>
public interface IViewer
{
    /// <summary>
    /// Set the priority of this plugin. A plugin with a higher priority may override one with lower priority.
    /// </summary>
    int Priority { get; }

    /// <summary>
    /// Do one-time job when application starts. You may extract necessary resource here.
    /// </summary>
    void Init();

    /// <summary>
    /// Determine whether this plugin can open this file. Please also check the file header, if applicable.
    /// </summary>
    bool CanHandle(string path);

    /// <summary>
    /// Do some preparation stuff before the window is showing.
    /// </summary>
    void Prepare(string path, ContextObject context);

    /// <summary>
    /// Start the loading process. During the process a busy indicator will be shown.
    /// Finish by setting context.IsBusy to false.
    /// </summary>
    void View(string path, ContextObject context);

    /// <summary>
    /// Release any unmanaged resource here.
    /// </summary>
    void Cleanup();
}