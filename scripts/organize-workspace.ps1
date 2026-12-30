$ErrorActionPreference='Stop'
$workspacePath=(Resolve-Path '.').Path
function WorkspaceTarget([string]$relative){
 $resolved=[System.IO.Path]::GetFullPath((Join-Path $workspacePath $relative))
 if(-not $resolved.StartsWith($workspacePath+[System.IO.Path]::DirectorySeparatorChar,[System.StringComparison]::OrdinalIgnoreCase)){throw "Target outside workspace: $resolved"}
 return $resolved
}
$operations=[System.Collections.Generic.List[object]]::new()
function MoveSafely([string]$sourceRelative,[string]$destinationRelative){
 $sourcePath=WorkspaceTarget $sourceRelative
 $destinationPath=WorkspaceTarget $destinationRelative
 if(-not(Test-Path -LiteralPath $sourcePath)){return}
 if(Test-Path -LiteralPath $destinationPath){throw "Destination exists: $destinationPath"}
 $parentPath=Split-Path -Parent $destinationPath
 New-Item -ItemType Directory -Path $parentPath -Force | Out-Null
 try{Move-Item -LiteralPath $sourcePath -Destination $destinationPath; $operations.Add([pscustomobject]@{Source=$sourceRelative;Destination=$destinationRelative;Status='Moved'})}
 catch{$operations.Add([pscustomobject]@{Source=$sourceRelative;Destination=$destinationRelative;Status='Retained';Reason=$_.Exception.Message})}
}
foreach($relative in @('src','软件','文档','归档/历史版本','归档/旧版原型','归档/测试记录','整理记录')){New-Item -ItemType Directory -Path (WorkspaceTarget $relative) -Force | Out-Null}
MoveSafely 'release-adaptive-folders/MaterialOrganizer-win32-x64' '软件/MaterialOrganizer-win32-x64'
if(-not(Test-Path -LiteralPath (WorkspaceTarget '软件/MaterialOrganizer-win32-x64/MaterialOrganizer.exe'))){throw 'Latest app could not be moved; stopping.'}
$latestOuter=WorkspaceTarget 'release-adaptive-folders'
if((Test-Path -LiteralPath $latestOuter) -and -not(Get-ChildItem -LiteralPath $latestOuter -Force | Select-Object -First 1)){Remove-Item -LiteralPath $latestOuter}
foreach($entry in @(Get-ChildItem -LiteralPath $workspacePath -Directory | Where-Object {$_.Name -eq 'release' -or $_.Name.StartsWith('release-')})){
 if($entry.Name -ne 'release-playback'){MoveSafely $entry.Name ('归档/历史版本/'+$entry.Name)}
}
foreach($entry in @(Get-ChildItem -LiteralPath $workspacePath -File | Where-Object {$_.Extension -in @('.js','.css') -or $_.Name -eq 'index.html'})){MoveSafely $entry.Name ('src/'+$entry.Name)}
MoveSafely 'README.md' '文档/历史开发记录.md'
MoveSafely '项目总览与开发计划.md' '文档/项目总览与开发计划.md'
MoveSafely 'REFACTOR.md' '文档/重构记录.md'
foreach($name in @('Shiguang.exe','Shiguang-v2.exe','desktop','dist')){MoveSafely $name ('归档/旧版原型/'+$name)}
MoveSafely 'test-output' '归档/测试记录/root-test-output'
MoveSafely '.test-profile' '归档/测试记录/root-test-profile'
MoveSafely 'test-failure.log' '归档/测试记录/test-failure.log'
MoveSafely '软件/MaterialOrganizer-win32-x64/test-output' '归档/测试记录/latest-test-output'
MoveSafely '软件/MaterialOrganizer-win32-x64/.test-profile' '归档/测试记录/latest-test-profile'
foreach($name in @('整理记录.tsv','整理记录.tsv.bak','整理记录.tsv.tmp')){MoveSafely $name ('整理记录/'+$name)}
$operations | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (WorkspaceTarget '归档/整理清单.json') -Encoding utf8
$operations | Group-Object Status | Select-Object Name,Count
$operations | Where-Object Status -eq 'Retained' | Select-Object Source,Reason
