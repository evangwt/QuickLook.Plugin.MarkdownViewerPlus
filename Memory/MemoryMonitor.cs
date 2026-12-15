using System;
using System.Diagnostics;

namespace QuickLook.Plugin.MarkdownViewerPlus.Memory;

public static class MemoryMonitor
{
    private const long WARNING_THRESHOLD = 100_000_000;
    private const long CRITICAL_THRESHOLD = 200_000_000;
    private const long MAX_THRESHOLD = 300_000_000;

    public static long GetCurrentMemoryUsage()
    {
        using var process = Process.GetCurrentProcess();
        return process.PrivateMemorySize64;
    }

    public static MemoryStatus CheckStatus()
    {
        var currentMemory = GetCurrentMemoryUsage();

        if (currentMemory > MAX_THRESHOLD) return MemoryStatus.Exceeded;
        if (currentMemory > CRITICAL_THRESHOLD) return MemoryStatus.Critical;
        if (currentMemory > WARNING_THRESHOLD) return MemoryStatus.Warning;

        return MemoryStatus.Normal;
    }

    public static void TryReleaseMemory()
    {
        GC.Collect(GC.MaxGeneration, GCCollectionMode.Optimized, blocking: false);
    }
}

public enum MemoryStatus
{
    Normal,
    Warning,
    Critical,
    Exceeded
}