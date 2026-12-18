import { config, fields, collection } from '@keystatic/core';
import { block } from '@keystatic/core/content-components';

// This file runs in the browser too, so use a PUBLIC_ env var (process.env is undefined there).
const storage =
  import.meta.env.PUBLIC_KEYSTATIC_STORAGE === 'github'
    ? ({ kind: 'github', repo: 'example-owner/example-repo' } as const)
    : ({ kind: 'local' } as const);

export default config({
  storage,
  collections: {
    posts: collection({
      label: 'Posts',
      slugField: 'title',
      path: 'src/content/posts/*',
      format: { contentField: 'body' },
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        body: fields.markdoc({
          label: 'Body',
          components: {
            sticker: block({
              label: 'Sticker',
              schema: {
                image: fields.image({ label: 'Image', directory: 'public/stickers', publicPath: '/stickers/' }),
                size: fields.select({
                  label: 'Size',
                  options: [
                    { label: 'Small', value: 'small' },
                    { label: 'Large', value: 'large' },
                  ],
                  defaultValue: 'small',
                }),
              },
            }),
          },
        }),
      },
    }),
  },
});
