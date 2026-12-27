import {execFileSync} from 'node:child_process';
export function vault(value,unlock=false){
 if(process.platform!=='win32')throw Error('The local credential vault currently requires Windows.');
 const lock='$v=ConvertTo-SecureString -String $s -AsPlainText -Force; ConvertFrom-SecureString $v';
 const open='$v=ConvertTo-SecureString $s; [Net.NetworkCredential]::new("",$v).Password';
 try{return execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','$ErrorActionPreference="Stop"; $s=[Console]::In.ReadToEnd(); '+(unlock?open:lock)],{input:value,encoding:'utf8',windowsHide:true,stdio:['pipe','pipe','pipe']}).trim()}catch{throw Error('Windows could not unlock this account. Reconnect it from the same Windows user.')}
}
