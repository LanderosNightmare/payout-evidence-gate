import {join} from 'node:path'
import {root,sandbox,processRules} from './workflow.mjs'
await sandbox(work=>processRules(join(root,'reference'),work))
console.log('All stored bundles, citations, source texts and decisions checked.')
