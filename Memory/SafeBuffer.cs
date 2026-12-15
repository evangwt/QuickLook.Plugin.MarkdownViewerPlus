using System;
using System.IO;
using System.Text;
using UtfUnknown;

namespace QuickLook.Plugin.MarkdownViewerPlus.Memory;

public class SafeBuffer : IDisposable
{
    private const int DEFAULT_CHUNK_SIZE = 50_000;
    private const int MAX_BUFFER_SIZE = 500_000;
    private const int MAX_TOTAL_READ = 500_000;

    private byte[] _buffer;
    private FileStream _stream;
    private int _currentLength;
    private long _totalRead;
    private bool _isDisposed;

    public int ChunkSize { get; }
    public long FileSize { get; }
    public long TotalRead => _totalRead;

    public SafeBuffer(string path, int chunkSize = DEFAULT_CHUNK_SIZE)
    {
        var fileInfo = new FileInfo(path);
        FileSize = fileInfo.Length;

        if (FileSize > MAX_TOTAL_READ)
        {
            throw new FileTooLargeException(FileSize, MAX_TOTAL_READ);
        }

        ChunkSize = Math.Min(chunkSize, MAX_BUFFER_SIZE);
        _buffer = new byte[Math.Min((int)FileSize, MAX_BUFFER_SIZE)];
        _currentLength = 0;
        _totalRead = 0;
        _isDisposed = false;

        _stream = new FileStream(
            path,
            FileMode.Open,
            FileAccess.Read,
            FileShare.ReadWrite | FileShare.Delete,
            4096);
    }

    public SafeBufferChunk ReadNextChunk()
    {
        if (_isDisposed || _stream == null)
            return SafeBufferChunk.Empty;

        var remainingInBuffer = _buffer.Length - _currentLength;
        var bytesToRead = Math.Min(ChunkSize, remainingInBuffer);
        bytesToRead = (int)Math.Min(bytesToRead, MAX_TOTAL_READ - _totalRead);

        if (bytesToRead <= 0)
        {
            var decodedContent = DecodeContent(_buffer, 0, _currentLength);
            return new SafeBufferChunk
            {
                Content = decodedContent,
                IsLast = true,
                TotalRead = _totalRead,
                StreamPosition = _stream.Position
            };
        }

        var bytesRead = _stream.Read(_buffer, _currentLength, bytesToRead);

        if (bytesRead == 0)
        {
            var decodedContent = DecodeContent(_buffer, 0, _currentLength);
            return new SafeBufferChunk
            {
                Content = decodedContent,
                IsLast = true,
                TotalRead = _totalRead,
                StreamPosition = _stream.Position
            };
        }

        _currentLength += bytesRead;
        _totalRead += bytesRead;

        var hasMore = _stream.Position < _stream.Length && _totalRead < MAX_TOTAL_READ;
        var content = DecodeContent(_buffer, 0, _currentLength);

        return new SafeBufferChunk
        {
            Content = hasMore ? content : DecodeContent(_buffer, 0, _currentLength),
            IsLast = !hasMore,
            TotalRead = _totalRead,
            StreamPosition = _stream.Position
        };
    }

    public string ReadAllAsString()
    {
        if (_isDisposed) return string.Empty;

        if (FileSize > MAX_TOTAL_READ)
        {
            throw new FileTooLargeException(FileSize, MAX_TOTAL_READ);
        }

        var totalBytes = (int)Math.Min(FileSize, MAX_TOTAL_READ);
        var totalRead = 0;

        while (totalRead < totalBytes)
        {
            var bytesRead = _stream.Read(_buffer, totalRead, totalBytes - totalRead);
            if (bytesRead == 0) break;

            totalRead += bytesRead;
        }

        _currentLength = totalRead;
        _totalRead = totalRead;

        return DecodeContent(_buffer, 0, totalRead);
    }

    public string ReadRangeAsString(long offset, int length)
    {
        if (_isDisposed) return string.Empty;

        length = Math.Min(length, MAX_BUFFER_SIZE);
        length = (int)Math.Min(length, FileSize - offset);

        if (length <= 0) return string.Empty;

        _stream.Seek(offset, SeekOrigin.Begin);
        var bytesRead = 0;

        while (bytesRead < length)
        {
            var read = _stream.Read(_buffer, bytesRead, length - bytesRead);
            if (read == 0) break;

            bytesRead += read;
        }

        return DecodeContent(_buffer, 0, bytesRead);
    }

    private string DecodeContent(byte[] buffer, int offset, int length)
    {
        if (length == 0) return string.Empty;

        var encoding = DetectEncoding(buffer, offset, length);
        return encoding.GetString(buffer, offset, length);
    }

    private Encoding DetectEncoding(byte[] buffer, int offset, int length)
    {
        var detectionResult = CharsetDetector.DetectFromBytes(buffer, offset, length);
        return detectionResult.Detected?.Encoding ?? Encoding.UTF8;
    }

    public void Reset()
    {
        _currentLength = 0;
        _totalRead = 0;

        if (_stream?.CanSeek == true)
        {
            _stream.Seek(0, SeekOrigin.Begin);
        }

        Array.Clear(_buffer, 0, _buffer.Length);
    }

    public void Dispose()
    {
        if (_isDisposed) return;

        if (_stream != null)
        {
            _stream.Dispose();
            _stream = null;
        }

        if (_buffer != null)
        {
            Array.Clear(_buffer, 0, _buffer.Length);
            _buffer = null;
        }

        _currentLength = 0;
        _totalRead = 0;
        _isDisposed = true;
    }
}

public class SafeBufferChunk
{
    public string Content { get; set; } = string.Empty;
    public bool IsLast { get; set; }
    public long TotalRead { get; set; }
    public long StreamPosition { get; set; }

    public static SafeBufferChunk Empty => new SafeBufferChunk
    {
        Content = string.Empty,
        IsLast = true
    };
}

public class FileTooLargeException : Exception
{
    public long FileSize { get; }
    public long MaxAllowed { get; }

    public FileTooLargeException(long fileSize, long maxAllowed)
        : base($"文件大小 {fileSize / 1024}KB 超过安全读取上限 {maxAllowed / 1024}KB")
    {
        FileSize = fileSize;
        MaxAllowed = maxAllowed;
    }

    public FileTooLargeException(string message) : base(message)
    {
    }
}
