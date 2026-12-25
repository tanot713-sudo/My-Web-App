
(function(){
  'use strict';
  function ready(fn){ if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',fn,{once:true}); else fn(); }
  ready(function(){
    var A=window.TanotDashboard;
    if(!A) return;
    var state=A.getState();
    state.bi=state.bi||{}; state.bi.model=state.bi.model||{roles:{},tables:[],relationships:[]}; state.bi.parameters=state.bi.parameters||{};
    if(!state.bi.parameters.chartEngine) state.bi.parameters.chartEngine='echarts';
    if(!state.bi.parameters.topN) state.bi.parameters.topN=10;
    var eCharts={};
    /* สีกราฟมาจาก chart-theme.js ทั้งหมด (โทเคน --ome-chart-*) — fallback เฉพาะตอนโหลดไม่ขึ้น */
    var FALLBACK_T={series:['#2A78D6','#EB6834','#1BAF7A','#EDA100','#E87BA4','#008300','#4A3AA7','#E34948'],grid:'#E6E9F2',axis:'#727C93',text:'#1F2430',textMuted:'#727C93',surface:'#FFFFFF',border:'#EAEDF5',font:'system-ui,sans-serif'};
    function theme(){var t=null;try{t=window.OmeChartTheme&&window.OmeChartTheme.get();}catch(e){}if(t&&window.Chart&&window.OmeChartTheme.chartjs)window.OmeChartTheme.chartjs(window.Chart);return t||FALLBACK_T;}
    function C(i){return theme().series[i%8];}
    function einit(el){return echarts.init(el,window.OmeChartTheme&&window.OmeChartTheme.echarts?window.OmeChartTheme.echarts():null);}

    function norm(s){return String(s==null?'':s).toLowerCase().replace(/\s+/g,' ').trim();}
    function colByKey(k){return (state.columns||[]).find(function(c){return c.key===k;})||null;}
    function colsByLabel(keys){
      var arr=state.columns||[];
      for(var i=0;i<arr.length;i++){var c=arr[i],n=norm(c.label); if(keys.some(function(k){return n.indexOf(norm(k))>=0;})) return c;}
      return null;
    }
    function firstRole(role, fallbacks){ return colByKey((state.bi.model.roles||{})[role]) || colsByLabel(fallbacks||[]); }
    function dateVal(v){if(v instanceof Date&&!isNaN(v))return v;var d=new Date(v);return isNaN(d)?null:d;}
    function activeRows(){ return (state.rows||[]).filter(function(r){
      if(state.globalQuery){var q=norm(state.globalQuery); if(!state.columns.some(function(c){return norm(r[c.key]).indexOf(q)>=0;}))return false;}
      var ok=true; Object.keys(state.dashboardFilters||{}).forEach(function(k){var f=state.dashboardFilters[k]; if(f!=null&&f!==''){var v=String(r[k]==null?'':r[k]); if(Array.isArray(f)){if(f.length&&!f.includes(v))ok=false;} else if(v!==String(f))ok=false;}});
      if(state.drill&&state.drill.key){if(String(r[state.drill.key]==null?'':r[state.drill.key])!==String(state.drill.value))ok=false;}
      var dk=state.dashboardDateCol; if(dk&&(state.dashboardDateFrom||state.dashboardDateTo)){var d=dateVal(r[dk]); if(d){var iso=d.toISOString().slice(0,10); if(state.dashboardDateFrom&&iso<state.dashboardDateFrom)ok=false; if(state.dashboardDateTo&&iso>state.dashboardDateTo)ok=false;}}
      return ok;
    });}
    function aggregate(rows, catKey, numKey){
      var m=new Map(); (rows||[]).forEach(function(r){var lab=r[catKey]; var label=lab==null||lab===''?'(blank)':String(lab); var v=numKey?Number(r[numKey]):1; if(!isFinite(v))v=0; m.set(label,(m.get(label)||0)+v);});
      return Array.from(m.entries()).sort(function(a,b){return b[1]-a[1];});
    }
    function commonText(){return {fontFamily:theme().font}}

    function patchRender(){
      var oldC=A.renderCustomView;if(oldC&&!oldC.__bi21){function wc(){oldC.apply(null,arguments); requestAnimationFrame(function(){setTimeout(function(){try{state=A.getState();if(!state)return;bindCustomProWidgets();}catch(e){console.warn('Custom BI render skipped',e);}},80);});} wc.__bi21=true;A.renderCustomView=wc;}
    }

    function bindCustomProWidgets(){
      if(!window.echarts)return;
      document.querySelectorAll('#customView .widget-body').forEach(function(body){
        var item=body.closest('.grid-stack-item'); if(!item)return; var wid=item.getAttribute('gs-id')||item.id; var w=(state.customWidgets||[]).find(function(x){return x.id===wid;}); if(!w||!w.config||w.config.engine!=='echarts')return;
        if(body.__biMounted)return; body.__biMounted=true; body.innerHTML=''; var id='biCustom_'+String(w.id).replace(/[^a-zA-Z0-9_-]/g,'_'); var div=document.createElement('div');div.id=id;div.style.width='100%';div.style.height='100%';body.appendChild(div);
        var cat=colByKey(w.config.catColKey)||firstRole('project',['project']);var num=colByKey(w.config.numColKey)||firstRole('actual',['actual','progress']);if(!cat)return;var arr=aggregate(activeRows(),cat.key,num?num.key:null).slice(0,Number(state.bi.parameters.topN||10));var ch=einit(div);eCharts[id]=ch;var typ=w.config.chartType||'bar';var opt={textStyle:commonText(),tooltip:{trigger:'axis'},grid:{left:75,right:15,top:15,bottom:35},xAxis:{type:'category',data:arr.map(function(x){return x[0]}),axisLabel:{fontSize:9,rotate:25}},yAxis:{type:'value'},series:[{type:typ==='line'?'line':'bar',data:arr.map(function(x){return x[1]}),smooth:true,itemStyle:{color:C(0)},areaStyle:typ==='line'?{opacity:.12}:undefined}]};ch.setOption(opt);ch.on('click',function(p){A.setDrill(cat.key,p.name);});
      });
    }

    function toggleFullscreenEl(target){
      if(!target)return;
      if(document.fullscreenElement){try{document.exitFullscreen();}catch(e){}return;}
      try{if(target.requestFullscreen)target.requestFullscreen();else if(target.webkitRequestFullscreen)target.webkitRequestFullscreen();}catch(e){}
    }
    function bindFullscreen(){
      /* Stage 7 (บั๊กเดียวกัน): ปุ่ม "⛶" มุมขวาบนของการ์ดกราฟแต่ละใบ (.widget-fullscreen, มี
         data-target ชี้การ์ดตัวเอง) ก็ไม่เคยมี event listener ผูกเช่นกัน — ผูกแบบ delegated ครั้งเดียว
         พอ เพราะการ์ดใหม่ๆ ที่สร้างทีหลัง (เช่น Custom View) ก็มีปุ่มนี้ซ้ำได้อีก */
      if(!document.__f61WidgetFsWired){
        document.__f61WidgetFsWired=true;
        document.addEventListener('click',function(e){
          var b=e.target.closest&&e.target.closest('.widget-fullscreen[data-target]');
          if(!b)return;
          toggleFullscreenEl(document.getElementById(b.getAttribute('data-target')));
        },true);
      }
    }

    function boot(){
      patchRender();bindFullscreen();
      window.addEventListener('resize',function(){Object.keys(eCharts).forEach(function(k){try{eCharts[k].resize();}catch(_){}});});
      /* สีกราฟเปลี่ยนตามสว่าง/มืด/สีเน้น — ECharts ต้อง dispose แล้ว init ใหม่ด้วยธีมใหม่ (ตัวรอบแกนกลางวาด Chart.js ใหม่เองอยู่แล้ว) */
      if(window.OmeChartTheme)window.OmeChartTheme.onChange(function(){
        try{
          var v=A.getCurrentView&&A.getCurrentView();
          if(v==='custom'){setTimeout(function(){state=A.getState();bindCustomProWidgets();},120);}
        }catch(e){console.warn('BI theme redraw skipped',e);}
      });
    }
    boot();
  });
})();
