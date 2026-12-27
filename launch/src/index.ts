import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Film} from './Film';
const FilmRoot=()=>React.createElement(Composition,{id:'SunnyLaunch',component:Film,durationInFrames:1680,fps:30,width:1920,height:1080});
registerRoot(FilmRoot);
