"use client";
import {useState,Suspense} from 'react';
import {useSearchParams} from 'next/navigation';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {ScholauApiProvider} from '@scholau/api/react';
import type {ScholauApi} from '@scholau/api';
import {TimetablePage} from '@/components/timetable/timetable-page';
import {MaterialQuiz} from '@/components/guest/material-quiz';
import {FlashcardDeck} from '@/components/lesson/flashcard-deck';
import {ShellFrame} from '@/components/shell/shell-frame';
import {HomeDashboard} from '@/components/home/home-dashboard';
import type {HomeSummary} from '@scholau/api';
const courses=[{offering_id:'bio',course_id:'bio',code:'BIO 101',title:'General Biology I',lessons_total:21,lessons_completed:8},{offering_id:'sta',course_id:'sta',code:'STA 111',title:'Descriptive Statistics',lessons_total:22,lessons_completed:4},{offering_id:'phy',course_id:'phy',code:'PHY 101',title:'General Physics I',lessons_total:12,lessons_completed:3}];
function Capture(){
 const params=useSearchParams();const view=params.get('view');
 const [client]=useState(()=>new QueryClient({defaultOptions:{queries:{retry:false}}}));
 const [api]=useState(()=>({getMyProfile:async()=>({id:'launch-demo',display_name:'Learner',username:'demo_learner',roles:['student']}),getMyLiveBattle:async()=>null,getHomeSummary:async()=>({server_time:new Date().toISOString(),display_name:'Learner',enrolled_courses:courses,streak:{current:7,longest:7,active_today:true},xp_total:1040}),getTimetable:async()=>({timezone:'Africa/Lagos',slots:[{id:'b1',courseId:'bio',day:1,start:'09:00',end:'11:00',notes:'Cell structure'},{id:'s1',courseId:'sta',day:2,start:'11:00',end:'13:00',notes:'Descriptive statistics'},{id:'p1',courseId:'phy',day:3,start:'09:00',end:'11:00',notes:'Motion and forces'},{id:'b2',courseId:'bio',day:4,start:'12:00',end:'14:00',notes:'Course revision'},{id:'s2',courseId:'sta',day:5,start:'10:00',end:'12:00',notes:'Practice questions'}]}),getPuzzleLibrary:async()=>({games:[]})}) as unknown as ScholauApi);
 const summary={server_time:new Date().toISOString(),display_name:'Learner',needs_onboarding:false,xp_total:1040,learning_xp_today:28,learning_xp_daily_cap:null,premium:false,streak:{current:7,longest:7,active_today:true,local_date:'2026-12-04'},continue_learning:null,enrolled_courses:courses,recent_activity:[],live_battle:null,unread_notifications:0} as HomeSummary;
 return <QueryClientProvider client={client}><ScholauApiProvider api={api}>{view==='timetable'?<TimetablePage/>:<ShellFrame pathname={view==='home'?'/home':'/study'} displayName="Learner" streak={summary.streak}><div className="mx-auto max-w-3xl">{view==='home'?<HomeDashboard owner="launch-demo" summary={summary}/>:view==='flashcards'?<main className="course-subpage"><header><p>PHY 101</p><h1>Flashcards</h1><span>Short course notes · grouped by topic</span></header><FlashcardDeck cards={[{id:'force',front:'Which quantity is measured in newtons?',back:'Force. The newton is the unit of force.',tag:'section'},{id:'units',front:'What is the unit of mass?',back:'Mass is measured in kilograms.',tag:'section'}]}/></main>:<MaterialQuiz/>}</div></ShellFrame>}</ScholauApiProvider></QueryClientProvider>
}
export default function CapturePage(){return <Suspense><Capture/></Suspense>}
