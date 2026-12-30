'use client';
/**
 * «هدفنا من سراج»: why Siraj exists, with a drawing in Siraj's own identity (the lamp over the open book).
 * The wording is the project owner's own text.
 */
import {Sheet} from './shared';

export function GoalSheet({onClose}:{onClose:()=>void}){
 return <Sheet full title="هدفنا من سراج" onClose={onClose}>
  <div className="sj-goal">
   <figure className="sj-goal-art" aria-hidden="true">
    <svg viewBox="0 0 320 220">
     <defs>
      <radialGradient id="sjGoalGlow" cx="50%" cy="38%" r="55%"><stop offset="0" stopColor="#E5C486" stopOpacity=".75"/><stop offset="1" stopColor="#E5C486" stopOpacity="0"/></radialGradient>
      <linearGradient id="sjGoalBook" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1A6B57"/><stop offset="1" stopColor="#0B3B31"/></linearGradient>
     </defs>
     <circle cx="160" cy="92" r="96" fill="url(#sjGoalGlow)"/>
     <g opacity=".22" stroke="#C9A45E" strokeWidth="1" fill="none">
      {Array.from({length:12},(_,i)=>{const a=i*30*Math.PI/180;return <line key={i} x1={160+Math.cos(a)*58} y1={92+Math.sin(a)*58} x2={160+Math.cos(a)*104} y2={92+Math.sin(a)*104}/>})}
     </g>
     <path d="M168 34C167 52 186 60 186 78C186 92 172 102 162 109C163 95 154 93 154 83C154 73 162 67 163 57C157 68 139 77 148 98C114 71 156 54 168 34Z" fill="#E5C486"/>
     <path d="M60 128C100 132 136 146 156 174V206C134 194 110 188 88 184Q60 178 60 152Z" fill="url(#sjGoalBook)"/>
     <path d="M260 128C220 132 184 146 164 174V206C186 194 210 188 232 184Q260 178 260 152Z" fill="url(#sjGoalBook)"/>
     <path d="M160 172V208" stroke="#E5C486" strokeWidth="2"/>
     <g stroke="#E5C486" strokeOpacity=".55" strokeWidth="1.4" fill="none">
      <path d="M82 150C106 154 128 162 144 176"/><path d="M82 162C104 166 124 172 140 184"/>
      <path d="M238 150C214 154 192 162 176 176"/><path d="M238 162C216 166 196 172 180 184"/>
     </g>
    </svg>
   </figure>
   <h2>سِراج</h2>
   <p>بدأ العمل على سراج في تشرين الثاني ٢٠٢٦، في صيدا، لبنان، من فكرة بسيطة: كيف نُعين الإنسان على أن يجعل للقرآن مكانًا في يومه، وأن يعود إليه كلّما انقطع؟</p>
   <p>صمّمنا سراج لمن يريد أن يبدأ بخطوة صغيرة، ولطالب العلم الذي يقرأ ويحفظ ويراجع مع معلّمه. فيه يجد كلٌّ منهما ما يعينه على متابعة صلاته وورده، ويجد المعلّم وسيلةً لمتابعة طلابه ومساعدتهم على التقدّم.</p>
   <p>نريد أن يكون سراج عونًا لمن يفتح المصحف اليوم، ولو ليقرأ آيةً واحدة، ولمن يعود إليه غدًا فيجد موضعه ويُكمل. فالأثر الذي نرجوه أن يألف القلبُ القرآن، وأن تبقى له صحبةٌ تمتدّ خارج الشاشة.</p>
   <blockquote>﴿وَسِرَاجًا مُّنِيرًا﴾<cite>الأحزاب: 46</cite></blockquote>
  </div>
 </Sheet>;
}
