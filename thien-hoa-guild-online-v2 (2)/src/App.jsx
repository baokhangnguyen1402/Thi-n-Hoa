import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, Bell, CalendarCheck, ChevronDown, CircleUserRound, Crown,
  LayoutDashboard, LogOut, Menu, Plus, Search, Shield, Swords, Users,
  ScrollText, Settings, X, Check, Clock3, UserRound, Megaphone, BarChart3
} from 'lucide-react';
import { supabase, isConfigured } from './lib/supabase';

const roleLabels = {
  owner: 'Đại Đương Gia', admin: 'Quản trị bang', war_manager: 'Bang chiến',
  dungeon_manager: 'Phó bản', builder: 'Xây dựng bang', member: 'Thành viên'
};
const roleOptions = Object.entries(roleLabels);
const initialMembers = [
  {id:'m1',character_name:'Ái Hoa',sect:'Cửu Linh',rank_title:'Đại Đương Gia',status:'active'},
  {id:'m2',character_name:'Thiên Y Bảo',sect:'Thần Tướng',rank_title:'Nhị Đương Gia',status:'active'},
  {id:'m3',character_name:'Lục Vân',sect:'Huyết Hà',rank_title:'Tam Đương Gia',status:'active'},
  {id:'m4',character_name:'Thiên Y Chi Hạ',sect:'Tố Vấn',rank_title:'Tứ Đương Gia',status:'active'},
  {id:'m5',character_name:'WangLin_MĐT',sect:'Huyết Hà',rank_title:'Ngũ Đương Gia',status:'active'}
];
const demoNotices = [
  {id:'n1',title:'Thông báo lịch Bang Chiến',body:'Các thành viên vui lòng xác nhận tham gia trước giờ tập hợp. Quản lý bang chiến cập nhật danh sách điểm danh tại mục Bang Chiến.',pinned:true,created_at:new Date().toISOString()},
  {id:'n2',title:'Chào mừng đến với Thiên Hoa',body:'Đây là không gian quản lý và kết nối thành viên Thiên Hoa. Hãy cập nhật hồ sơ nhân vật để tiện theo dõi hoạt động bang.',pinned:false,created_at:new Date(Date.now()-86400000).toISOString()}
];

function App() {
  const [session,setSession] = useState(null);
  const [profile,setProfile] = useState(null);
  const [members,setMembers] = useState(initialMembers);
  const [events,setEvents] = useState([]);
  const [attendance,setAttendance] = useState([]);
  const [notices,setNotices] = useState(demoNotices);
  const [strategies,setStrategies] = useState([]);
  const [page,setPage] = useState('overview');
  const [loading,setLoading] = useState(true);
  const [authMode,setAuthMode] = useState('login');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [displayName,setDisplayName] = useState('');
  const [error,setError] = useState('');
  const [query,setQuery] = useState('');
  const [modal,setModal] = useState('');
  const [draft,setDraft] = useState({});
  const [mobileNav,setMobileNav] = useState(false);
  const role = profile?.role || 'member';
  const canManage = ['owner','admin','war_manager','dungeon_manager','builder'].includes(role);
  const canWar = ['owner','admin','war_manager'].includes(role);
  const canAdmin = ['owner','admin'].includes(role);

  useEffect(() => {
    if (!isConfigured) { setLoading(false); return; }
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase) { setProfile(null); setLoading(false); return; }
    let alive = true;
    async function load() {
      setLoading(true);
      const [p,m,e,a,n,s] = await Promise.all([
        supabase.from('profiles').select('*').eq('id',session.user.id).single(),
        supabase.from('members').select('*').order('created_at'),
        supabase.from('war_events').select('*').order('event_date',{ascending:false}),
        supabase.from('attendance').select('*'),
        supabase.from('announcements').select('*').order('pinned',{ascending:false}).order('created_at',{ascending:false}),
        supabase.from('war_strategies').select('*').order('created_at',{ascending:false})
      ]);
      if (!alive) return;
      if (p.data) setProfile(p.data);
      if (m.data) setMembers(m.data);
      if (e.data) setEvents(e.data);
      if (a.data) setAttendance(a.data);
      if (n.data) setNotices(n.data);
      if (s.data) setStrategies(s.data);
      setLoading(false);
    }
    load();
    const channel = supabase.channel('guild-live')
      .on('postgres_changes',{event:'*',schema:'public',table:'members'},()=>supabase.from('members').select('*').order('created_at').then(({data})=>data&&setMembers(data)))
      .on('postgres_changes',{event:'*',schema:'public',table:'attendance'},()=>supabase.from('attendance').select('*').then(({data})=>data&&setAttendance(data)))
      .on('postgres_changes',{event:'*',schema:'public',table:'announcements'},()=>supabase.from('announcements').select('*').order('pinned',{ascending:false}).order('created_at',{ascending:false}).then(({data})=>data&&setNotices(data)))
      .on('postgres_changes',{event:'*',schema:'public',table:'war_strategies'},()=>supabase.from('war_strategies').select('*').order('created_at',{ascending:false}).then(({data})=>data&&setStrategies(data)))
      .subscribe();
    return () => { alive=false; supabase.removeChannel(channel); };
  },[session]);

  const activeMembers = members.filter(m=>m.status==='active').length;
  const presentCount = attendance.filter(a=>a.status==='present').length;
  const filteredMembers = useMemo(()=>members.filter(m=>(m.character_name+' '+m.sect+' '+m.rank_title).toLowerCase().includes(query.toLowerCase())),[members,query]);

  async function authenticate(e) {
    e.preventDefault(); setError('');
    if (!supabase) return;
    const result = authMode==='login'
      ? await supabase.auth.signInWithPassword({email,password})
      : await supabase.auth.signUp({email,password,options:{data:{display_name:displayName||email.split('@')[0]}}});
    if (result.error) setError(result.error.message);
    else if (authMode==='signup') setError('Đã gửi yêu cầu đăng ký. Kiểm tra email nếu xác minh được bật.');
  }
  async function logout(){ await supabase?.auth.signOut(); setSession(null); }
  async function saveMember(e) {
    e.preventDefault();
    const row={character_name:draft.character_name,sect:draft.sect||'Chưa cập nhật',rank_title:draft.rank_title||'Thành viên',status:draft.status||'active',note:draft.note||''};
    if (isConfigured) {
      const result=draft.id?await supabase.from('members').update(row).eq('id',draft.id):await supabase.from('members').insert(row);
      if(result.error){alert(result.error.message);return;}
      const {data}=await supabase.from('members').select('*').order('created_at'); if(data)setMembers(data);
    } else setMembers(old=>draft.id?old.map(m=>m.id===draft.id?{...m,...row}:m):[...old,{...row,id:crypto.randomUUID()}]);
    setModal('');
  }
  async function saveNotice(e) {
    e.preventDefault();
    const row={title:draft.title,body:draft.body,pinned:Boolean(draft.pinned),created_by:session?.user?.id||null};
    if(isConfigured){const {error}=await supabase.from('announcements').insert(row);if(error){alert(error.message);return;}const {data}=await supabase.from('announcements').select('*').order('created_at',{ascending:false});if(data)setNotices(data);}
    else setNotices(old=>[{...row,id:crypto.randomUUID(),created_at:new Date().toISOString()},...old]);
    setModal('');
  }
  async function createEvent(e) {
    e.preventDefault();
    const row={title:draft.title,event_date:draft.event_date||new Date().toISOString().slice(0,10),description:draft.description||'',created_by:session?.user?.id||null};
    if(isConfigured){const {error}=await supabase.from('war_events').insert(row);if(error){alert(error.message);return;}const {data}=await supabase.from('war_events').select('*').order('event_date',{ascending:false});if(data)setEvents(data);}
    else setEvents(old=>[{...row,id:crypto.randomUUID()},...old]);
    setModal('');
  }
  async function saveStrategy(e) {
    e.preventDefault();
    const row={title:draft.title, battlefield:draft.battlefield||'', objective:draft.objective||'', formation:draft.formation||'', movement:draft.movement||'', notes:draft.notes||'', created_by:session?.user?.id||null};
    if(isConfigured){const {data,error}=await supabase.from('war_strategies').insert(row).select().single();if(error){alert(error.message);return;}setStrategies(old=>[data,...old]);}
    else setStrategies(old=>[{...row,id:crypto.randomUUID(),created_at:new Date().toISOString()},...old]);
    setModal('');
  }
  async function markAttendance(eventId,memberId,status) {
    const row={event_id:eventId,member_id:memberId,status,marked_by:session?.user?.id||null};
    if(isConfigured){const {error}=await supabase.from('attendance').upsert(row,{onConflict:'event_id,member_id'});if(error){alert(error.message);return;}const {data}=await supabase.from('attendance').select('*');if(data)setAttendance(data);}
    else setAttendance(old=>[...old.filter(a=>!(a.event_id===eventId&&a.member_id===memberId)),{...row,id:crypto.randomUUID()}]);
  }
  async function changeRole(userId,newRole) {
    if(!canAdmin)return;
    const {error}=await supabase.from('profiles').update({role:newRole}).eq('id',userId);
    if(error)alert(error.message);
  }
  const nav = [
    ['overview','Tổng quan',LayoutDashboard],['members','Thành viên',Users],['war','Bang chiến',Swords],
    ['attendance','Chuyên cần',CalendarCheck],['strategy','Chiến thuật',ScrollText],['notices','Thông báo',Megaphone],
    ...(canAdmin?[['permissions','Phân quyền',Shield]]:[])
  ];
  if (!isConfigured) return <SetupScreen />;
  if (!session) return <AuthScreen mode={authMode} setMode={setAuthMode} email={email} setEmail={setEmail} password={password} setPassword={setPassword} displayName={displayName} setDisplayName={setDisplayName} onSubmit={authenticate} error={error}/>;
  if (loading) return <div className="loading-screen"><div className="seal">天</div><p>Đang mở quyển bang phổ…</p></div>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'open':''}`}>
      <div className="brand"><div className="brand-mark">天</div><div><b>THIÊN HOA</b><small>GUILD CHRONICLE</small></div><button className="icon-btn mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="guild-label">TỔNG QUAN BANG HỘI</div>
      <nav>{nav.map(([id,label,Icon])=><button key={id} className={page===id?'nav-item active':'nav-item'} onClick={()=>{setPage(id);setMobileNav(false)}}><Icon size={18}/><span>{label}</span>{id==='notices'&&<i>{notices.length}</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="realm-card"><div className="realm-icon"><Crown/></div><div><b>Thiên Hoa</b><small>Đồng tâm · Đồng hành</small></div></div><div className="user-mini"><div className="avatar">{(profile?.display_name||'T').slice(0,1).toUpperCase()}</div><div className="user-info"><b>{profile?.display_name||session.user.email}</b><small>{roleLabels[role]}</small></div><button className="icon-btn" title="Đăng xuất" onClick={logout}><LogOut size={16}/></button></div></div>
    </aside>
    {mobileNav&&<div className="scrim" onClick={()=>setMobileNav(false)}/>}
    <main className="main-area">
      <header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)}><Menu/></button><div className="breadcrumb">THIÊN HOA <span>/</span> {nav.find(n=>n[0]===page)?.[1]?.toUpperCase()}</div><div className="top-actions"><span className="live-dot">ĐANG ĐỒNG BỘ</span><button className="icon-btn" onClick={()=>setPage('notices')}><Bell size={18}/></button><div className="top-avatar">{(profile?.display_name||'T').slice(0,1).toUpperCase()}</div></div></header>
      <div className="content">
        {page==='overview'&&<Overview members={members} events={events} attendance={attendance} notices={notices} activeMembers={activeMembers} presentCount={presentCount} setPage={setPage}/>}
        {page==='members'&&<MembersPage members={filteredMembers} query={query} setQuery={setQuery} canManage={canManage} onAdd={()=>{setDraft({});setModal('member')}} onEdit={m=>{setDraft(m);setModal('member')}}/>}
        {page==='war'&&<WarPage events={events} members={members} attendance={attendance} canWar={canWar} onAdd={()=>{setDraft({});setModal('event')}} onMark={markAttendance}/>}
        {page==='attendance'&&<AttendancePage members={members} events={events} attendance={attendance}/>}
        {page==='strategy'&&<StrategyPage strategies={strategies} canWar={canWar} onAdd={()=>{setDraft({});setModal('strategy')}} onDelete={async id=>{if(!confirm('Xóa phương án chiến thuật này?'))return;if(isConfigured){const {error}=await supabase.from('war_strategies').delete().eq('id',id);if(error){alert(error.message);return;}}setStrategies(old=>old.filter(x=>x.id!==id));}}/>}
        {page==='notices'&&<NoticesPage notices={notices} canManage={canManage} onAdd={()=>{setDraft({});setModal('notice')}}/>}
        {page==='permissions'&&<PermissionsPage currentRole={role} canAdmin={canAdmin}/>}
      </div>
      <footer className="footer">天 THIÊN HOA <span>•</span> GUILD CHRONICLE <span>•</span> Lưu giữ hành trình đồng hành</footer>
    </main>
    {modal&&<Modal title={modal==='member'?(draft.id?'Cập nhật thành viên':'Thêm thành viên'):modal==='event'?'Tạo buổi bang chiến':modal==='strategy'?'Lập phương án chiến thuật':'Đăng thông báo'} onClose={()=>setModal('')}>
      {modal==='member'&&<form onSubmit={saveMember} className="form-grid"><Field label="Tên nhân vật"><input required value={draft.character_name||''} onChange={e=>setDraft({...draft,character_name:e.target.value})}/></Field><Field label="Môn phái"><input value={draft.sect||''} onChange={e=>setDraft({...draft,sect:e.target.value})} placeholder="Ví dụ: Huyết Hà"/></Field><Field label="Chức vụ"><input value={draft.rank_title||''} onChange={e=>setDraft({...draft,rank_title:e.target.value})}/></Field><Field label="Trạng thái"><select value={draft.status||'active'} onChange={e=>setDraft({...draft,status:e.target.value})}><option value="active">Đang hoạt động</option><option value="reserve">Dự bị</option><option value="inactive">Tạm nghỉ</option></select></Field><Field label="Ghi chú" wide><textarea value={draft.note||''} onChange={e=>setDraft({...draft,note:e.target.value})}/></Field><button className="primary-btn full" type="submit">Lưu thành viên</button></form>}
      {modal==='event'&&<form onSubmit={createEvent} className="form-grid"><Field label="Tên buổi bang chiến" wide><input required value={draft.title||''} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder="Ví dụ: Bang chiến tuần 24"/></Field><Field label="Ngày tổ chức"><input type="date" value={draft.event_date||new Date().toISOString().slice(0,10)} onChange={e=>setDraft({...draft,event_date:e.target.value})}/></Field><Field label="Ghi chú" wide><textarea value={draft.description||''} onChange={e=>setDraft({...draft,description:e.target.value})}/></Field><button className="primary-btn full" type="submit">Tạo buổi điểm danh</button></form>}
      {modal==='strategy'&&<form onSubmit={saveStrategy} className="form-grid"><Field label="Tên phương án" wide><input required value={draft.title||''} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder="Ví dụ: Phòng thủ cứ điểm trung tâm"/></Field><Field label="Chiến trường / bản đồ"><input value={draft.battlefield||''} onChange={e=>setDraft({...draft,battlefield:e.target.value})} placeholder="Tên bản đồ hoặc khu vực"/></Field><Field label="Mục tiêu"><input value={draft.objective||''} onChange={e=>setDraft({...draft,objective:e.target.value})} placeholder="Mục tiêu trận đấu"/></Field><Field label="Đội hình phân công" wide><textarea value={draft.formation||''} onChange={e=>setDraft({...draft,formation:e.target.value})} placeholder="Chia tổ, vai trò, người phụ trách..."/></Field><Field label="Di chuyển / phối hợp" wide><textarea value={draft.movement||''} onChange={e=>setDraft({...draft,movement:e.target.value})} placeholder="Ghi chú hướng triển khai và phối hợp..."/></Field><Field label="Ghi chú khác" wide><textarea value={draft.notes||''} onChange={e=>setDraft({...draft,notes:e.target.value})}/></Field><button className="primary-btn full" type="submit">Lưu chiến thuật</button></form>}
      {modal==='notice'&&<form onSubmit={saveNotice} className="form-grid"><Field label="Tiêu đề" wide><input required value={draft.title||''} onChange={e=>setDraft({...draft,title:e.target.value})}/></Field><Field label="Nội dung" wide><textarea required rows="5" value={draft.body||''} onChange={e=>setDraft({...draft,body:e.target.value})}/></Field><label className="check-line"><input type="checkbox" checked={!!draft.pinned} onChange={e=>setDraft({...draft,pinned:e.target.checked})}/> Ghim thông báo</label><button className="primary-btn full" type="submit">Đăng thông báo</button></form>}
    </Modal>}
  </div>;
}

function SetupScreen(){return <div className="auth-wrap"><div className="auth-card setup-card"><div className="brand-mark big">天</div><p className="eyebrow">GUILD CHRONICLE · THIÊN HOA</p><h1>Khởi tạo bang phổ</h1><p className="muted">Ứng dụng đã có giao diện và cấu trúc dữ liệu. Để bật đăng nhập và đồng bộ online, hãy cấu hình Supabase.</p><ol className="setup-steps"><li>Tạo project Supabase.</li><li>Chạy file <code>supabase/schema.sql</code> trong SQL Editor.</li><li>Sao chép <code>.env.example</code> thành <code>.env</code> và điền Project URL + anon key.</li><li>Chạy <code>npm install</code> rồi <code>npm run dev</code>.</li></ol><a className="primary-btn link-btn" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Mở Supabase <ChevronDown size={16}/></a><p className="tiny">Không đưa service_role key vào website.</p></div></div>}

function AuthScreen({mode,setMode,email,setEmail,password,setPassword,displayName,setDisplayName,onSubmit,error}){return <div className="auth-wrap"><div className="auth-card"><div className="brand-mark big">天</div><p className="eyebrow">THIÊN HOA · GUILD CHRONICLE</p><h1>{mode==='login'?'Trở lại Thiên Hoa':'Gia nhập hệ thống'}</h1><p className="muted">Đăng nhập để xem hoạt động và thông tin bang hội.</p><form onSubmit={onSubmit} className="auth-form">{mode==='signup'&&<Field label="Tên hiển thị"><input value={displayName} onChange={e=>setDisplayName(e.target.value)} required/></Field>}<Field label="Email"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></Field><Field label="Mật khẩu"><input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength="6" required/></Field>{error&&<p className="error-text">{error}</p>}<button className="primary-btn full">{mode==='login'?'Đăng nhập':'Tạo tài khoản'}</button></form><button className="text-btn" onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'Chưa có tài khoản? Đăng ký':'Đã có tài khoản? Đăng nhập'}</button><p className="tiny">Tài khoản mới mặc định là Thành viên. Quản trị viên sẽ cấp quyền phù hợp.</p></div></div>}

function Overview({members,events,attendance,notices,activeMembers,presentCount,setPage}){const latest=events[0];const rate=attendance.length?Math.round(presentCount/attendance.length*100):0;return <><div className="hero"><div className="hero-copy"><p className="eyebrow">HỒ SƠ BANG HỘI · MÙA ĐỒNG HÀNH</p><h1>Thiên Hoa <em>—</em> Đồng tâm đồng hành.</h1><p>Nơi lưu giữ từng trận chiến, từng dấu chân và những người đã cùng nhau đi qua hành trình.</p><div className="hero-meta"><span><span className="gold-dot"/> Bang hội đang hoạt động</span><span>•</span><span>Guild Chronicle</span></div></div><div className="hero-seal">天<span>花</span></div></div><div className="section-heading"><div><p className="eyebrow">BẢNG ĐIỀU KHIỂN</p><h2>Tổng quan bang hội</h2></div><span className="date-label">{new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'2-digit',month:'long',year:'numeric'})}</span></div><div className="stats-grid"><Stat icon={Users} label="Thành viên hoạt động" value={activeMembers} note={`Tổng hồ sơ: ${members.length}`}/><Stat icon={Swords} label="Buổi bang chiến" value={events.length} note="Đã ghi nhận"/><Stat icon={CalendarCheck} label="Lượt có mặt" value={presentCount} note="Từ các buổi điểm danh"/><Stat icon={Activity} label="Tỷ lệ có mặt" value={`${rate}%`} note="Trên các lượt điểm danh"/></div><div className="overview-grid"><section className="panel"><div className="panel-head"><div><p className="eyebrow">HOẠT ĐỘNG</p><h3>Hành trình bang chiến</h3></div><button className="subtle-btn" onClick={()=>setPage('war')}>Xem chi tiết</button></div>{latest?<div className="featured-event"><div className="event-icon"><Swords/></div><div><b>{latest.title}</b><small>{new Date(latest.event_date+'T00:00:00').toLocaleDateString('vi-VN')} · {latest.description||'Bang chiến Thiên Hoa'}</small></div><span className="status-pill">Đã tạo</span></div>:<Empty text="Chưa có buổi bang chiến nào được tạo."/>}<div className="panel-foot"><span className="muted">Dữ liệu được cập nhật khi quản lý điểm danh.</span><button className="text-btn" onClick={()=>setPage('attendance')}>Theo dõi chuyên cần →</button></div></section><section className="panel"><div className="panel-head"><div><p className="eyebrow">TIN TỨC NỘI BỘ</p><h3>Thông báo mới</h3></div><button className="subtle-btn" onClick={()=>setPage('notices')}>Tất cả</button></div>{notices.slice(0,3).map(n=><div className="notice-row" key={n.id}><div className="notice-bullet"><ScrollText size={16}/></div><div><b>{n.title}</b><small>{new Date(n.created_at).toLocaleDateString('vi-VN')}</small></div>{n.pinned&&<span className="pin-label">GHIM</span>}</div>)}{!notices.length&&<Empty text="Chưa có thông báo."/>}</section></div><div className="quote-strip"><span>“</span><p>Một người có thể đi rất nhanh. Một bang hội chỉ có thể đi thật xa khi không ai bị bỏ lại phía sau.</p><small>— THIÊN HOA</small></div></>}

function Stat({icon:Icon,label,value,note}){return <div className="stat-card"><div className="stat-top"><span>{label}</span><Icon size={18}/></div><strong>{value}</strong><small>{note}</small></div>}
function MembersPage({members,query,setQuery,canManage,onAdd,onEdit}){return <><PageTitle eyebrow="HỒ SƠ NHÂN SỰ" title="Thành viên Thiên Hoa" desc="Quản lý danh sách, môn phái và trạng thái hoạt động của từng thành viên." action={canManage&&<button className="primary-btn" onClick={onAdd}><Plus size={16}/> Thêm thành viên</button>}/><div className="toolbar"><div className="search-box"><Search size={17}/><input placeholder="Tìm tên nhân vật, môn phái..." value={query} onChange={e=>setQuery(e.target.value)}/></div><span className="muted">{members.length} hồ sơ</span></div><div className="panel table-panel"><table><thead><tr><th>THÀNH VIÊN</th><th>MÔN PHÁI</th><th>CHỨC VỤ</th><th>TRẠNG THÁI</th><th></th></tr></thead><tbody>{members.map(m=><tr key={m.id}><td><div className="member-cell"><div className="avatar small">{m.character_name.slice(0,1)}</div><b>{m.character_name}</b></div></td><td>{m.sect}</td><td>{m.rank_title}</td><td><span className={`member-status ${m.status}`}>{m.status==='active'?'Đang hoạt động':m.status==='reserve'?'Dự bị':'Tạm nghỉ'}</span></td><td>{canManage&&<button className="subtle-btn" onClick={()=>onEdit(m)}>Sửa</button>}</td></tr>)}</tbody></table>{!members.length&&<Empty text="Không tìm thấy thành viên phù hợp."/>}</div></>}
function WarPage({events,members,attendance,canWar,onAdd,onMark}){const [selected,setSelected]=useState(events[0]?.id||'');useEffect(()=>{if(!selected&&events[0])setSelected(events[0].id)},[events]);const current=events.find(e=>e.id===selected);return <><PageTitle eyebrow="CHIẾN ĐƯỜNG" title="Điểm danh bang chiến" desc="Tạo buổi bang chiến và ghi nhận tình hình tham gia của từng thành viên." action={canWar&&<button className="primary-btn" onClick={onAdd}><Plus size={16}/> Tạo buổi mới</button>}/>{!events.length?<div className="panel"><Empty text="Chưa có buổi bang chiến. Tạo buổi đầu tiên để bắt đầu điểm danh."/></div>:<><div className="event-selector">{events.map(e=><button key={e.id} className={selected===e.id?'event-tab selected':'event-tab'} onClick={()=>setSelected(e.id)}><CalendarCheck size={16}/><span>{e.title}<small>{new Date(e.event_date+'T00:00:00').toLocaleDateString('vi-VN')}</small></span></button>)}</div>{current&&<div className="panel"><div className="panel-head"><div><p className="eyebrow">DANH SÁCH ĐIỂM DANH</p><h3>{current.title}</h3></div><span className="status-pill">{attendance.filter(a=>a.event_id===selected).length}/{members.length} đã ghi nhận</span></div><div className="attendance-list">{members.map(m=>{const a=attendance.find(x=>x.event_id===selected&&x.member_id===m.id);return <div className="attendance-row" key={m.id}><div className="member-cell"><div className="avatar small">{m.character_name.slice(0,1)}</div><div><b>{m.character_name}</b><small>{m.sect}</small></div></div><div className="attendance-actions">{[['present','Có mặt'],['late','Trễ'],['absent','Vắng'],['excused','Có phép']].map(([v,l])=><button disabled={!canWar} key={v} className={`att-btn ${a?.status===v?'chosen '+v:''}`} onClick={()=>onMark(selected,m.id,v)}>{l}</button>)}</div></div>})}</div></div>}</>}</>}
function AttendancePage({members,events,attendance}){
  const now=new Date(); const monthKey=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
  const monthEvents=events.filter(e=>String(e.event_date).slice(0,7)===monthKey);
  const rows=members.map(m=>{
    const monthRecords=attendance.filter(a=>a.member_id===m.id&&monthEvents.some(e=>e.id===a.event_id));
    const present=monthRecords.filter(a=>['present','late'].includes(a.status)).length;
    const total=monthRecords.length;
    return {...m,total,present,late:monthRecords.filter(a=>a.status==='late').length,absent:monthRecords.filter(a=>a.status==='absent').length,excused:monthRecords.filter(a=>a.status==='excused').length,progress:Math.min(6,present),reward:present>=6?'Gacha + Mini Game':present>=4?'Mini Game':'Chưa đạt'};
  }).sort((a,b)=>b.present-a.present);
  const gacha=rows.filter(m=>m.present>=6).length, mini=rows.filter(m=>m.present>=4).length;
  return <><PageTitle eyebrow="THỐNG KÊ HOẠT ĐỘNG" title="Chuyên cần & quyền lợi" desc={`Theo dõi 6 trận Bang Chiến trong tháng ${monthKey}. Có mặt hoặc đi trễ được tính là tham gia.`}/>
    <div className="reward-rules"><div><b>6/6 trận</b><strong>Gacha thẻ tháng + Mini Game</strong></div><div><b>4–5/6 trận</b><strong>Mini Game</strong></div><div><b>0–3/6 trận</b><strong>Chưa đủ điều kiện</strong></div></div>
    <div className="stats-grid compact"><Stat icon={CalendarCheck} label="Trận trong tháng" value={`${monthEvents.length}/6`} note="Số trận đã tạo"/><Stat icon={Crown} label="Đủ Gacha" value={gacha} note="Thành viên đạt 6/6"/><Stat icon={Activity} label="Đủ Mini Game" value={mini} note="Từ 4/6 trận"/><Stat icon={Users} label="Thành viên" value={members.length} note="Tổng hồ sơ"/></div>
    <div className="panel table-panel"><div className="panel-head"><div><p className="eyebrow">BẢNG THÀNH TÍCH</p><h3>Tiến độ chuyên cần tháng này</h3></div><span className="muted">{monthEvents.length} / 6 trận đã ghi nhận</span></div><table><thead><tr><th>THÀNH VIÊN</th><th>TIẾN ĐỘ</th><th>THAM GIA</th><th>VẮNG</th><th>QUYỀN LỢI</th></tr></thead><tbody>{rows.map(m=><tr key={m.id}><td><b>{m.character_name}</b></td><td><div className="progress-track"><i style={{width:`${m.progress/6*100}%`}}/></div><small>{m.progress}/6</small></td><td className="good">{m.present}</td><td className="bad">{m.absent}</td><td><span className={`reward-pill ${m.present>=6?'gold':m.present>=4?'silver':'muted-pill'}`}>{m.reward}</span></td></tr>)}</tbody></table>{!rows.length&&<Empty text="Chưa có dữ liệu chuyên cần."/ >}</div>
  </>;
}
function StrategyPage({strategies,canWar,onAdd,onDelete}){return <><PageTitle eyebrow="CHIẾN ĐƯỜNG · MẬT LỆNH" title="Chiến thuật Bang Chiến" desc="Kho lưu trữ phương án, đội hình, mục tiêu và cách phối hợp của Thiên Hoa." action={canWar&&<button className="primary-btn" onClick={onAdd}><Plus size={16}/> Tạo chiến thuật</button>}/><div className="strategy-intro"><Swords size={30}/><div><b>Mưu lược trước giờ khai chiến</b><p>Ghi lại kế hoạch để các thành viên cùng xem và chuẩn bị trước mỗi trận.</p></div></div><div className="strategy-grid">{strategies.map(s=><article className="strategy-card" key={s.id}><div className="strategy-card-top"><span className="eyebrow">{s.battlefield||'CHIẾN THUẬT THIÊN HOA'}</span><time>{s.created_at?new Date(s.created_at).toLocaleDateString('vi-VN'):''}</time></div><h3>{s.title}</h3>{s.objective&&<p><b>Mục tiêu:</b> {s.objective}</p>}{s.formation&&<p><b>Đội hình:</b> {s.formation}</p>}{s.movement&&<p><b>Di chuyển:</b> {s.movement}</p>}{s.notes&&<p>{s.notes}</p>}{canWar&&<button className="subtle-btn" onClick={()=>onDelete(s.id)}>Xóa phương án</button>}</article>)}</div>{!strategies.length&&<div className="panel"><Empty text="Chưa có chiến thuật. Quản lý Bang Chiến có thể tạo phương án đầu tiên."/></div>}</>}

function NoticesPage({notices,canManage,onAdd}){return <><PageTitle eyebrow="TIN TỨC NỘI BỘ" title="Thông báo bang hội" desc="Thông tin điều hành, lịch hoạt động và những lời nhắn gửi đến thành viên." action={canManage&&<button className="primary-btn" onClick={onAdd}><Plus size={16}/> Viết thông báo</button>}/><div className="notice-feed">{notices.map(n=><article className="notice-card" key={n.id}><div className="notice-card-top"><span className="eyebrow">{n.pinned?'THÔNG BÁO GHIM':'BẢN TIN THIÊN HOA'}</span><time>{new Date(n.created_at).toLocaleString('vi-VN')}</time></div><h3>{n.title}</h3><p>{n.body}</p></article>)}{!notices.length&&<div className="panel"><Empty text="Chưa có thông báo nội bộ."/></div>}</div></>}
function PermissionsPage({currentRole,canAdmin}){const [profiles,setProfiles]=useState([]);useEffect(()=>{if(isConfigured&&canAdmin)supabase.from('profiles').select('*').order('created_at').then(({data})=>data&&setProfiles(data))},[canAdmin]);return <><PageTitle eyebrow="THIẾT LẬP HỆ THỐNG" title="Phân quyền quản trị" desc="Mỗi tài khoản có vai trò riêng. Chỉ Đại Đương Gia và Quản trị bang được thay đổi quyền."/><div className="role-grid">{roleOptions.map(([r,label])=><div className="role-card" key={r}><div className="role-icon"><Shield size={18}/></div><b>{label}</b><small>{r==='owner'?'Toàn quyền hệ thống':r==='admin'?'Quản lý tài khoản và dữ liệu':r==='war_manager'?'Bang chiến và điểm danh':r==='dungeon_manager'?'Nội dung phó bản':'Quản lý xây dựng bang'}</small><code>{r}</code></div>)}</div>{canAdmin?<div className="panel table-panel"><div className="panel-head"><div><p className="eyebrow">TÀI KHOẢN</p><h3>Thành viên có quyền truy cập</h3></div><span className="muted">Chỉ Đại Đương Gia được chỉnh quyền</span></div><table><thead><tr><th>TÊN HIỂN THỊ</th><th>VAI TRÒ</th><th>ID TÀI KHOẢN</th></tr></thead><tbody>{profiles.map(p=><tr key={p.id}><td><b>{p.display_name}</b></td><td><select value={p.role} disabled={currentRole!=='owner'||p.role==='owner'} onChange={async e=>{const v=e.target.value;const {error}=await supabase.from('profiles').update({role:v}).eq('id',p.id);if(error)alert(error.message);else setProfiles(old=>old.map(x=>x.id===p.id?{...x,role:v}:x))}}>{roleOptions.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></td><td><code>{p.id.slice(0,8)}…</code></td></tr>)}</tbody></table></div>:<div className="panel"><Empty text="Chỉ Đại Đương Gia mới có quyền thay đổi vai trò. Quản trị bang có thể xem danh sách tài khoản."/></div>}</>}
function PageTitle({eyebrow,title,desc,action}){return <div className="page-title"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{desc}</p></div>{action}</div>}
function Field({label,children,wide}){return <label className={`field ${wide?'wide':''}`}><span>{label}</span>{children}</label>}
function Empty({text}){return <div className="empty-state"><ScrollText size={24}/><p>{text}</p></div>}
function Modal({title,onClose,children}){return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><X/></button></div>{children}</div></div>}

export default App;
