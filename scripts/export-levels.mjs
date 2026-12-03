// Dump levels as JSON so tools written in other languages can check them.
import { levels } from '../src/levels.js';
process.stdout.write(JSON.stringify(levels.map(({ design, ...l }) => l), null, 1));
