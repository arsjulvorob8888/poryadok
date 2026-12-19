import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import {useRouterState} from './router'
import {BackupStatus,Updates} from './lib/local-copy'
import {Shell} from './components/shell'
import {Strategy} from './components/strategy'
import {Today} from './components/today'
import {GoalsView} from './components/goals-view'
import {TasksView} from './components/tasks-view'
import {TimingView} from './components/timing-view'
import {HabitsView} from './components/habits-view'
import {RoutineView} from './components/routine-view'
import {StatsView} from './components/stats-view'
import {LibraryView} from './components/more-view'
function Account(){return <div className="space-y-5"><h1 className="font-display text-4xl">Кабинет</h1><Updates/><section className="space-y-4 rounded-card border border-line bg-panel p-6"><h2 className="font-display text-2xl">Данные и восстановление</h2><BackupStatus/></section></div>}
const views={'/zamysel':Strategy,'/':Today,'/goals':GoalsView,'/tasks':TasksView,'/timing':TimingView,'/habits':HabitsView,'/routine':RoutineView,'/stats':StatsView,'/projects':()=> <LibraryView section="project"/>,'/ideas':()=> <LibraryView section="ideas"/>,'/people':()=> <LibraryView section="people"/>,'/books':({shelf})=><LibraryView section="books" shelf={shelf||'lists'}/>,'/account':Account}
function Desktop(){
 const {pathname,search}=useRouterState({select:s=>s.location})
 const Page=views[pathname]||Strategy
 const [fresh,set]=useState(window.orbit.fresh)
 useEffect(()=>{window.scrollTo(0,0)},[pathname])
 return <Shell>{fresh&&<section className="mb-5 rounded-2xl border border-gold bg-panel p-5"><h2 className="mb-2 font-display text-2xl">Перенос из браузера</h2><p className="mb-3 text-mist">Открой JSON из кабинета прежней версии. Сначала увидишь количество записей. Позже импорт будет доступен в кабинете.</p><button className="rounded-full bg-gold px-4 py-2 text-ink" onClick={()=>window.orbit.action('import').then(m=>{if(m)alert(m)})}>Выбрать JSON</button><button className="ml-4" onClick={()=>{window.orbit.action('dismiss');set(false)}}>Позже</button></section>}<Page shelf={search.shelf}/></Shell>
}
createRoot(document.getElementById('app')).render(<Desktop/>)
