export type PageState =
    | 'NORMAL_CONTENT'
    | 'SOFT_INTERSTITIAL'
    | 'LOGIN_REQUIRED'
    | 'CAPTCHA'
    | 'SECURITY_CHALLENGE'
    | 'ACCESS_DENIED'
    | 'OTHER_BLOCKED_STATE';

export type SafePageAction = {
    kind: 'ACTIVATE';
    elementPath: string;
    confidence: number;
};

export type PageStateMetrics = {
    meaningfulTextLength: number;
    majorRegionCount: number;
    structuralDiversity: number;
    repeatedCollectionCount: number;
    actionableControlCount: number;
};

export type PageStateClassification = {
    state: PageState;
    confidence: number;
    safeActions: readonly SafePageAction[];
    metrics: PageStateMetrics;
};

export type SoftContinuationDiagnostic = {
    attempt: number;
    actionConfidence: number;
    pageChanged: boolean;
    previousState: PageState;
    newState: PageState;
};

export type PageStateDiagnostics = {
    initial: PageStateClassification;
    final: PageStateClassification;
    continuationAttempts: readonly SoftContinuationDiagnostic[];
};
