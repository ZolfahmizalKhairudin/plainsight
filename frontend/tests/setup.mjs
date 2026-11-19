// Lets tests import app modules the way Vite does, without the ".js" extension.
import { register } from 'node:module'

register('./resolve-extensionless.mjs', import.meta.url)
