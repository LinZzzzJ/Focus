param([string]$Server = 'aliyun')
$ErrorActionPreference = 'Stop'
$secure = Read-Host 'New Focus DeepSeek key' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) |
        ssh.exe -T -o BatchMode=yes -o StrictHostKeyChecking=yes $Server 'python3 -I /opt/focus/rotate_key.py'
    if ($LASTEXITCODE -ne 0) { throw 'Rotation failed. Check the key and SSH access.' }
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    $secure.Dispose()
}
