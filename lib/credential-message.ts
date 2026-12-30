import {SIGN_IN_URL} from './site-url';
/** The text staff copy to send someone their sign-in details. The link always opens the live sign-in page. */
export function credentialMessage(value:{name?:string;username:string;password:string;canChangePassword?:boolean},_origin?:string){
 return `السلام عليكم ورحمة الله وبركاته\n\n${value.name?value.name+'،\n':''}هذه بيانات حسابك على سِراج:\n\nرابط الدخول: ${SIGN_IN_URL}\nاسم المستخدم: ${value.username}\nكلمة السر: ${value.password}\n\n${value.canChangePassword===false?'لتغيير كلمة السر، تواصل مع المشرف أو المشرف الأساسي.':'يمكنك تغيير كلمة السر من الإعدادات.'}`;
}
