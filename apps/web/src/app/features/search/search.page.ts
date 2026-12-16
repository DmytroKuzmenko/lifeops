import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { IonBackButton } from '@ionic/angular/ion-back-button';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonIcon } from '@ionic/angular/ion-icon';
import { IonItem } from '@ionic/angular/ion-item';
import { IonLabel } from '@ionic/angular/ion-label';
import { IonList } from '@ionic/angular/ion-list';
import { IonSearchbar } from '@ionic/angular/ion-searchbar';
import { IonText } from '@ionic/angular/ion-text';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { NavController } from '@ionic/angular/nav-controller';
import { TranslocoDirective } from '@jsverse/transloco';
import { addIcons } from 'ionicons';
import { add, checkmarkDone, play } from 'ionicons/icons';

import { MIN_QUERY_LENGTH, type Task, normalizeText } from '@lifeops/domain';

import { LaunchService } from '../../core/executions/launch.service';
import { LaunchpadService } from '../../core/tasks/launchpad.service';
import { TaskCatalogService } from '../../core/tasks/task-catalog.service';
import { FeedbackService } from '../../core/ui/feedback.service';
import { PressDirective } from '../../shared/press.directive';

/** Search-and-launch (V0-SCOPE F3). Tap launches and returns home; long press offers options. */
@Component({
  selector: 'app-search-page',
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonSearchbar,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonIcon,
    IonButton,
    IonText,
    TranslocoDirective,
    PressDirective,
  ],
  template: `
    <ng-container *transloco="let t">
      <ion-header>
        <ion-toolbar>
          <ion-buttons slot="start">
            <ion-back-button defaultHref="/home" text="" [attr.aria-label]="t('common.back')" />
          </ion-buttons>
          <ion-searchbar
            [placeholder]="t('search.placeholder')"
            [debounce]="0"
            (ionInput)="query.set($event.detail.value ?? '')"
            enterkeyhint="go"
            (keydown.enter)="launchFirst()"
            data-testid="search-input"
          />
        </ion-toolbar>
      </ion-header>
      <ion-content>
        @if (!searchable()) {
          <ion-text color="medium">
            <p class="ion-padding" data-testid="search-hint">{{ t('search.hint') }}</p>
          </ion-text>
        } @else if (results().length) {
          <ion-list data-testid="search-results">
            @for (task of results(); track task.id) {
              <ion-item
                button
                [detail]="false"
                appPress
                (appTap)="launch(task)"
                (appLongPress)="launcher.chooseAction(task)"
                data-testid="search-result"
              >
                <ion-icon
                  slot="start"
                  color="primary"
                  [name]="task.defaultMode === 'timer' ? 'play' : 'checkmark-done'"
                  aria-hidden="true"
                />
                <ion-label>
                  <h2>{{ task.title }}</h2>
                  @if (task.aliases.length) {
                    <p>{{ task.aliases.join(', ') }}</p>
                  }
                </ion-label>
              </ion-item>
            }
          </ion-list>
        } @else {
          <div class="ion-padding" data-testid="search-empty">
            <ion-text color="medium">
              <p>{{ t('search.noMatches', { query: trimmed() }) }}</p>
            </ion-text>
            <ion-button (click)="create()" data-testid="search-create">
              <ion-icon aria-hidden="true" slot="start" name="add" />
              {{ t('search.create', { query: trimmed() }) }}
            </ion-button>
          </div>
        }
      </ion-content>
    </ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPage {
  protected readonly launcher = inject(LaunchService);
  private readonly launchpad = inject(LaunchpadService);
  private readonly catalog = inject(TaskCatalogService);
  private readonly feedback = inject(FeedbackService);
  private readonly nav = inject(NavController);
  private readonly searchbar = viewChild(IonSearchbar);

  protected readonly query = signal('');
  protected readonly trimmed = computed(() => this.query().trim().replace(/\s+/g, ' '));
  protected readonly searchable = computed(
    () => normalizeText(this.query()).length >= MIN_QUERY_LENGTH,
  );
  protected readonly results = computed(() => this.launchpad.search(this.query()));

  constructor() {
    addIcons({ add, checkmarkDone, play });
  }

  /** Ionic lifecycle: focus the field once the page transition has finished. */
  ionViewDidEnter(): void {
    void this.searchbar()?.setFocus();
  }

  protected async launch(task: Task): Promise<void> {
    await this.launcher.launch(task);
    await this.nav.navigateBack('/home');
  }

  protected async launchFirst(): Promise<void> {
    const first = this.results()[0];
    if (first) await this.launch(first);
  }

  protected async create(): Promise<void> {
    try {
      await this.catalog.create({ title: this.trimmed() });
      await this.feedback.info('search.created');
    } catch (error) {
      await this.feedback.error(error);
    }
  }
}
