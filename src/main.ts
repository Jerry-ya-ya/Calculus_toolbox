import { bootstrapApplication } from '@angular/platform-browser';
import { provideZoneChangeDetection } from '@angular/core';
import { MathKnowledgeComponent } from './app/math-knowledge.component';
import { provideHttpClient } from '@angular/common/http';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { observeEmbedSize } from './embed';

const languages = ['zh-TW', 'en', 'ja', 'ko'];
const query = new URLSearchParams(window.location.search);
const language = query.get('lang') || 'zh-TW';
document.documentElement.lang = languages.includes(language) ? language : 'zh-TW';
document.documentElement.dataset['theme'] = query.get('theme') === 'light' ? 'light' : 'dark';

bootstrapApplication(MathKnowledgeComponent, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideHttpClient(),
    ...provideTranslateService({
      lang: document.documentElement.lang,
      fallbackLang: 'zh-TW',
      loader: provideTranslateHttpLoader({ prefix: 'i18n/', suffix: '.json' })
    })
  ]
}).then(module => {
  const stop = observeEmbedSize();
  module.onDestroy(stop);
}).catch(() => {
  document.body.textContent = '無法啟動科目工具，請重新載入頁面。';
});
