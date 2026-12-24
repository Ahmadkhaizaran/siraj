import type {Metadata} from 'next';
import StudentJoin from '../../components/student-join';
export const metadata:Metadata={title:'تسجيل طالب | سِراج',description:'استمارة تسجيل طالب بحلقات المسجد على سِراج.',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function JoinPage(){return <StudentJoin/>}
