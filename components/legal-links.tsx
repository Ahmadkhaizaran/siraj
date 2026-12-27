// Links to the privacy policy and the account-deletion page. Google Play needs both reachable inside the app.
export default function LegalLinks({className=''}:{className?:string}){
 return <p className={'legal-links '+className}><a href="/privacy">سياسة الخصوصية</a><span aria-hidden="true">·</span><a href="/delete-account">طلب حذف الحساب</a></p>
}
