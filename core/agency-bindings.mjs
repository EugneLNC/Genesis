// Check free names in changing handwritten functions before anyone can
// adopt them. Acorn only parses. QuickJS, not this pass, executes the code.
// The check is about a missing input, never about the merit of a choice.
import {parse} from 'acorn'
const globals=new Set(('Object Array Number String Boolean BigInt Symbol Set Map WeakMap WeakSet '+
 'NaN Infinity undefined JSON Math RegExp Reflect Error TypeError RangeError SyntaxError '+
 'EvalError ReferenceError URIError isFinite isNaN parseFloat parseInt encodeURI decodeURI '+
 'encodeURIComponent decodeURIComponent globalThis ArrayBuffer Uint8Array Uint16Array Int8Array '+
 'Int16Array Int32Array Uint32Array Float32Array Float64Array DataView').split(' '))
const make=(outer,fn=false)=>({outer,fn,local:new Set()})
const declare=(p,s)=>{
 if(!p)return
 switch(p.type){
  case 'Identifier':s.local.add(p.name);break
  case 'RestElement':declare(p.argument,s);break
  case 'AssignmentPattern':declare(p.left,s);break
  case 'ArrayPattern':for(const x of p.elements)declare(x,s);break
  case 'ObjectPattern':for(const x of p.properties)declare(x.value||x,s);break
 }
}
function bound(s,k){
 for(;s;s=s.outer)if(s.local.has(k))return true
 return globals.has(k)
}
export function missingName(code){
 const root=parse(code,{ecmaVersion:2022})
 const reads=[]
 function visit(n,s){
  if(!n||typeof n!=='object')return
  const t=n.type
  if(Array.isArray(n)){for(const item of n)visit(item,s);return}
  if(!t)return
  switch(t){
   case 'Literal':case 'TemplateElement':case 'PrivateIdentifier':case 'MetaProperty':
   case 'BreakStatement':case 'ContinueStatement':return
   case 'Identifier':reads.push([n.name,s]);return
   case 'LabeledStatement':visit(n.body,s);return
   case 'UnaryExpression':
    if(n.operator==='typeof'&&n.argument.type==='Identifier')return
    break
   case 'ClassDeclaration':declare(n.id,s)
   // fall through
   case 'ClassExpression':
    s=make(s);declare(n.id,s);visit(n.superClass,s);visit(n.body,s);return
   case 'FunctionDeclaration':declare(n.id,s)
   // fall through
   case 'FunctionExpression':case 'ArrowFunctionExpression':
    s=make(s,true)
    if(t!=='ArrowFunctionExpression')s.local.add('arguments')
    declare(n.id,s)
    for(const p of n.params)declare(p,s)
    visit(n.params,s);visit(n.body,s);return
   case 'VariableDeclaration':{
    let scope=s
    if(n.kind==='var')while(scope.outer&&!scope.fn)scope=scope.outer
    for(const def of n.declarations){
     declare(def.id,scope)
     visit(def.id,s);visit(def.init,s)
    }
    return
   }
   case 'Property':case 'MethodDefinition':case 'PropertyDefinition':
    if(n.computed)visit(n.key,s)
    visit(n.value,s);return
   case 'MemberExpression':
    visit(n.object,s)
    if(n.computed)visit(n.property,s)
    return
   case 'CatchClause':s=make(s);declare(n.param,s);break
   case 'BlockStatement':case 'StaticBlock':case 'ForStatement':
   case 'ForInStatement':case 'ForOfStatement':case 'SwitchStatement':
    s=make(s);break
  }
  for(const k of Object.keys(n))visit(n[k],s)
 }
 visit(root,make(null,true))
 // Hoisted and forward references to locals are allowed. Unbound names in
 // otherwise untested branches are still found. This is not a TDZ proof.
 return reads.find(([k,s])=>!bound(s,k))?.[0]
}
export function checkBindings(m){
 for(const field of ['code','learn']){
  const key=missingName(m[field])
  if(key){
   const error=Error('程序引用了未声明的名字')
   // Only the short identifier is useful to the author, never a local
   // binding's value, the guest's exception object or the host stack.
   error.binding=/^[a-zA-Z_$][\w$]{0,23}$/.test(key)?key:'(标识符)'
   error.section=field
   throw error
  }
 }
}
