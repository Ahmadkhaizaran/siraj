import type {Metadata} from 'next';
import StudentJoin from '../../components/student-join';
export const metadata:Metadata={title:'التسجيل | سِراج',description:'استمارة تسجيل على سِراج.',robots:{index:false,follow:false},referrer:'no-referrer'};
export default function JoinPage(){return <StudentJoin/>}
