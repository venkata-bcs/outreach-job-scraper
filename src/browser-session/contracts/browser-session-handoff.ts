import type {
    AccessEvaluation,
} from '../../core/contracts/access-evaluation.js';

import type {
    PageState,
} from '../../page-state/contracts/page-state.js';


export type BrowserSessionHandoffResult = {
    sessionId:
        string;

    createdAt:
        number;

    expiresAt:
        number;

    finalUrl:
        string;

    pageState:
        PageState;

    evaluation:
        AccessEvaluation;
};


export type BrowserSessionStatus = {
    sessionId:
        string;

    state:
        'ACTIVE';

    createdAt:
        number;

    expiresAt:
        number;

    currentUrl:
        string;
};
