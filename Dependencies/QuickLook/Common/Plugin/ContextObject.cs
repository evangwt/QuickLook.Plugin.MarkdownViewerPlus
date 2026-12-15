// Stub for QuickLook.Common.Plugin.ContextObject

using System.ComponentModel;
using System.Runtime.CompilerServices;
using System.Windows;

namespace QuickLook.Common.Plugin;

public enum Themes
{
    None,
    Dark,
    Light
}

public class ContextObject : INotifyPropertyChanged
{
    private bool _isBusy;
    private string _title = string.Empty;
    private object _viewerContent;
    private Themes _theme = Themes.None;

    public object Source { get; set; }

    public string Title
    {
        get => _title;
        set { _title = value; OnPropertyChanged(); }
    }

    public object ViewerContent
    {
        get => _viewerContent;
        set { _viewerContent = value; OnPropertyChanged(); }
    }

    public bool IsBusy
    {
        get => _isBusy;
        set { _isBusy = value; OnPropertyChanged(); }
    }

    public Size PreferredSize { get; set; } = new Size(800, 600);

    public bool CanResize { get; set; } = true;

    public Themes Theme
    {
        get => _theme;
        set { _theme = value; OnPropertyChanged(); }
    }

    public event PropertyChangedEventHandler PropertyChanged;

    protected void OnPropertyChanged([CallerMemberName] string propertyName = null)
    {
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(propertyName));
    }
}