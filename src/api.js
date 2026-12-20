const KEY='quizscope.session';
export const getToken=()=>sessionStorage.getItem(KEY);
export const setToken=token=>token?sessionStorage.setItem(KEY,token):sessionStorage.removeItem(KEY);
export async function api(path, options={}){
  const token=getToken();
  const response=await fetch('/api'+path,{
    method:options.method||'GET',
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    ...(options.body!==undefined?{body:JSON.stringify(options.body)}:{})
  });
  let body;
  try{body=await response.json();}catch{throw new Error('Сервер недоступний або повернув некоректну відповідь.');}
  if(!response.ok){
    if(response.status===401&&token&&!path.startsWith('/auth/login')){
      setToken(null);window.dispatchEvent(new Event('quizscope:expired'));
    }
    throw new Error(body.error||'Не вдалося виконати запит.');
  }
  return body;
}
