export const ACCOUNT_TYPES=Object.freeze({'DEMO-HOSP-GPO':'GPO','DEMO-INF-GPO':'GPO','DEMO-COMM-STD':'Other','DEMO-HOSP-WAC':'WAC','DEMO-HOSP-340B':'340B','DEMO-INF-WAC':'WAC','DEMO-INF-340B':'340B'});
export const accountType=account=>ACCOUNT_TYPES[account]||'Unmapped';
