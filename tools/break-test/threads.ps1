# the busiest threads of the test copy's processes, in % of one core:  thr.ps1 <seconds>
param([double]$s=3)
$ps=Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object { $_.CommandLine -like '*pro/profile*' -or $_.CommandLine -like '*pro\profile*' }
$kind=@{}; foreach($p in $ps){ $k='browser'; if($p.CommandLine -match '--type=([\w-]+)'){$k=$matches[1]}; if($p.CommandLine -match 'utility-sub-type=([\w.]+)'){$k=$matches[1]}; $kind[[int]$p.ProcessId]=$k }
function Snap { $h=@{}; foreach($i in $kind.Keys){ try{ $q=[Diagnostics.Process]::GetProcessById($i); foreach($t in $q.Threads){ try{$h["$i/$($t.Id)"]=$t.TotalProcessorTime.TotalMilliseconds}catch{} } }catch{} }; $h }
$a=Snap; $t0=Get-Date; Start-Sleep -Milliseconds ($s*1000); $b=Snap; $d=((Get-Date)-$t0).TotalMilliseconds
$r=foreach($k in $b.Keys){ $v=$b[$k]-[double]$a[$k]; $id=[int]$k.Split('/')[0]; [pscustomobject]@{K=$kind[$id];P=$id;T=$k;V=[math]::Round($v/$d*100,1)} }
$r | Group-Object P | ForEach-Object { "{0,-34} {1,6} total {2,6:n0}%  threads: {3}" -f $_.Group[0].K,$_.Name,($_.Group|Measure-Object V -Sum).Sum,(($_.Group|Sort-Object V -Descending|Select-Object -First 5|ForEach-Object{$_.V}) -join ' ') } | Sort-Object
