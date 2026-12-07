function resolveRuntime(env=process.env){
  const render=env.RENDER==='true';
  const host=render?'0.0.0.0':env.HOST||'127.0.0.1';
  const port=Number(env.PORT||4173);
  if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT должен быть целым числом от 1 до 65535.');
  const configuredOrigin=env.PUBLIC_ORIGIN||(render?env.RENDER_EXTERNAL_URL:'');
  let publicOrigin='';
  if(configuredOrigin){
    let url;try{url=new URL(configuredOrigin);}catch{throw new Error('PUBLIC_ORIGIN должен быть полным адресом сайта с http:// или https://.');}
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('PUBLIC_ORIGIN должен содержать только протокол и домен сайта.');
    publicOrigin=url.origin;
  }
  return {host,port,publicOrigin,cookieSecure:env.COOKIE_SECURE==='true'||publicOrigin.startsWith('https://')};
}
module.exports={resolveRuntime};
