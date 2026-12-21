// The editor (Keystatic), with its fields from keystatic.config.ts.
import { Keystatic } from '@keystatic/core/ui';
import config from '../../keystatic.config';
import { slimPictures } from './pictures';

slimPictures();
export default function Editor() {
  return <Keystatic config={config as any} appSlug={{ envName: '', value: undefined }} />;
}
