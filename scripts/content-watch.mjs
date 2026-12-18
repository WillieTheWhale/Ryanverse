// Dev server only. The site's text lives in content/, outside Astro's own content folder, so the dev server does not
// notice when the editor adds or removes a file there, and a new page answers "not found" until a restart.
// This tells the dev server to forget its list of pages whenever something in content/ changes. Open tabs are not
// reloaded (that would also reload the editor in the middle of a save): refresh the site's tab to see the change.
import { join } from 'node:path';

export default function contentWatch() {
  return {
    name: 'content-watch',
    hooks: {
      'astro:server:setup': ({ server }) => {
        const dir = join(server.config.root, 'content');
        server.watcher.add(dir);
        let timer;
        const changed = (file) => {
          if (!file.startsWith(dir)) return;
          clearTimeout(timer);
          timer = setTimeout(() => {
            for (const env of Object.values(server.environments)) {
              if (env.name !== 'client') env.hot.send('astro:content-changed', {});
            }
          }, 150);
        };
        server.watcher.on('add', changed).on('unlink', changed).on('change', changed);
      },
    },
  };
}
