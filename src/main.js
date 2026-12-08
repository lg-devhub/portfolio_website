import './styles/tokens.css';
import './styles/base.css';
import './styles/sections.css';

import { initStage } from './js/stage.js';
import { initAnimations } from './js/animations.js';

const stage = initStage();
initAnimations(stage);
