import React, {useRef} from 'react';
import {createPortal} from 'react-dom';
import {ChevronRight, X} from 'lucide-react';
import {cast, byRole} from './cast.mjs';
import './mascots.css';

export function Mascot({role, active = false}) {
  const member = byRole.get(role);
  if (!member) return null;
  return <img className={'mascot' + (active ? ' isWorking' : '')}
    src={member.src} alt="" aria-hidden="true" width="40" height="40" draggable={false}/>;
}

export function TeamDirectory() {
  const ref = useRef(null);
  return <>
    <button className="meetTeam" aria-haspopup="dialog"
      aria-label="Meet the production team" onClick={() => ref.current.showModal()}>
      {cast.length} agents <ChevronRight size={13}/>
    </button>
    {createPortal(<dialog ref={ref} className="castDialog" aria-labelledby="castTitle"
      onClick={e => { if (e.target === ref.current) ref.current.close() }}>
      <div className="castContent">
        <div className="castTitle">
          <h2 id="castTitle">Meet the production team</h2>
          <button aria-label="Close team" onClick={() => ref.current.close()}><X size={18}/></button>
        </div>
        <p>Preset scenes use the Illustrator. Custom 2D and 3D shots use the Creative Animator.</p>
        <ul>{cast.map(({role, description}) =>
          <li key={role}>
            <Mascot role={role}/>
            <div><strong>{role}</strong><p>{description}</p></div>
          </li>
        )}</ul>
      </div>
    </dialog>, document.body)}
  </>;
}
