// Read the Git index, not the working tree. Report locations, never the match.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const git=(args,input)=>execFileSync('git',args,{input,cwd,windowsHide:true,maxBuffer:64*1024*1024})
const entries=git(['ls-files','--stage','-z']).toString().split('\0').filter(Boolean).map(line=>{
 const sep=line.indexOf('\t')
 const [mode,id,stage]=line.slice(0,sep).split(' ')
 if(!/^100(644|755)$/.test(mode)||stage!=='0')throw Error('请先处理索引中的链接、子模块或合并冲突。')
 return {name:line.slice(sep+1),id}
})
if(!entries.length)throw Error('请先暂存准备发布的文件。')
const content=git(['cat-file','--batch'],entries.map(e=>e.id+'\n').join(''))
const rules=[
 ['疑似访问凭据',/\b(?:sk[-_]|g(?:hp|ho|hs|hu|hr)_|github_pat_|glpat-|xox[baprs]-|AIza|AKIA|ASIA|rk_live_)[a-zA-Z0-9_.-]{14,}|-----BEGIN [^-]+PRIVATE KEY-----|Bearer[ \t]+[A-Za-z0-9_.=-]{16,}/],
 ['疑似密钥赋值',/\b(?:[A-Z_]*API_?KEY|CLIENT_SECRET|PASSWORD|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY)['"]?[ \t]*[:=][ \t]*['"]?[a-z0-9._+/=-]{12,}/i],
 ['带凭据的链接',/https?:\/\/[^/\s]+:[^/\s@]+@|[?&](token|auth|key|api_key|signature)=[\w.%+-]{8,}/i],
 ['本地用户路径',/[a-z]:[\\/]+(?:users|documents and settings)[\\/]+|\/(?:home|Users)\/[\w.-]+\//i],
 ['邮箱地址',/[\w.+-]{1,64}@[\w.-]{1,253}\.[a-z]{2,}/i]
]
let offset=0,failed=0
function issue(name,reason,line=''){
 console.error(JSON.stringify(name),line,reason)
 failed++
}
for(const {name,id} of entries){
 const end=content.indexOf(10,offset)
 const [sha,type,num]=content.toString('ascii',offset,end).split(' ')
 if(sha!==id||type!=='blob'||!Number.isSafeInteger(Number(num)))throw Error('Git 对象不完整。')
 const data=content.subarray(end+1,end+1+Number(num))
 offset=end+2+data.length
 if(/(^|\/)(?:data|test-results|showcase|node_modules|\.godot|\.git|\.codex)(\/|$)|(^|\/)\.genesis-|(\.sqlite(?:3)?(?:-\w+)?|\.key|\.pem|\.pfx|\.log|\.db|\.pt|\.pth|\.ckpt|\.safetensors|\.zip|\.exe|\.gz)$/i.test(name)||
    name!=='.env.example'&&/(^|\/)\.env(\.|$)/i.test(name))issue(name,'请排除本机文件')
 if(data.length>10*1024**2)issue(name,'大文件需要单独复核')
 if(name==='.env.example'&&data.toString().split(/\r?\n/).some(line=>!/^\s*(?:#.*|(?:DEEPSEEK_API_KEY|DEEPSEEK_MODEL)=)?\s*$/.test(line)))
  issue(name,'示例配置只能保留空值')
 if(data.includes(0)&&!/^((art|docs|client)\/[\w.-]+\.(png|rgba|wav))$/.test(name))
  issue(name,'未知二进制文件')
 const text=data.toString('utf8')
 for(const [label,rule] of rules){
  const match=rule.exec(text)
  if(match)issue(name,label,text.slice(0,match.index).split('\n').length)
 }
}
if(offset!==content.length)throw Error('未能核对完整的 Git 索引。')
if(failed)process.exitCode=1
else console.log('已检查 '+entries.length+' 个暂存文件。发布前仍需人工复核资源和提交历史。')
