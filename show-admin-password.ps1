Set-Location -LiteralPath $PSScriptRoot
Add-Type -AssemblyName System.Windows.Forms;
Add-Type -AssemblyName System.Drawing;
$entry = Select-String -LiteralPath '.env' -Pattern '^RELAY_DEMO_ADMIN_PASSWORD=.+' | Select-Object -First 1;
if (!$entry) { $entry = Select-String -LiteralPath '.env' -Pattern '^RELAY_DEMO_PASSWORD=' | Select-Object -First 1 }
if (!$entry) { [void][Windows.Forms.MessageBox]::Show('Local demo password missing from .env.','Relay'); exit 1 };
$form = New-Object Windows.Forms.Form;
$form.Text = 'Relay - Local admin password';
$form.Font = New-Object Drawing.Font('Segoe UI',11);
$form.ClientSize = New-Object Drawing.Size(540,220);
$form.StartPosition = 'CenterScreen'; $form.TopMost = $true; $form.MaximizeBox = $false; $form.FormBorderStyle = 'FixedDialog';
$info = New-Object Windows.Forms.Label; $info.SetBounds(20,16,500,60);
$info.Text = 'Email:  admin@relay.test' + [Environment]::NewLine + 'Password:';
$box = New-Object Windows.Forms.TextBox; $box.ReadOnly = $true; $box.Font = New-Object Drawing.Font('Consolas',13);
$box.SetBounds(20,78,500,36); $box.Text = $entry.Line.Split('=',2)[1];
$copy = New-Object Windows.Forms.Button; $copy.SetBounds(20,125,205,38); $copy.Text = 'Copy password';
$copy.Add_Click({try { [Windows.Forms.Clipboard]::SetText($box.Text); $copy.Text = 'Copied' } catch { $box.Focus(); $box.SelectAll(); $copy.Text = 'Press Ctrl+C' }});
$close = New-Object Windows.Forms.Button; $close.SetBounds(400,125,120,38); $close.Text = 'Close'; $close.Add_Click({$form.Close()});
$note = New-Object Windows.Forms.Label; $note.SetBounds(20,175,500,35); $note.Text = 'For privacy this window closes after 3 minutes.';
$form.Controls.AddRange(@($info,$box,$copy,$close,$note)); $form.CancelButton = $close;
$timer = New-Object Windows.Forms.Timer; $timer.Interval = 180000; $timer.Add_Tick({$form.Close()});
$form.Add_Shown({
    $form.Activate()
    [void]$box.Focus()
    $box.SelectAll()
    $timer.Start()
    if ($form.Visible -and $box.Visible -and $box.Text.Length -gt 0) {
        [Console]::WriteLine('Relay password field is visible.')
    }
})
[void]$form.ShowDialog(); $timer.Dispose(); $form.Dispose()
