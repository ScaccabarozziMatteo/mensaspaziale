import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'menu-section',
  templateUrl: './menu-section.component.html',
  styleUrls: ['../menu.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { display: 'block' },
})
export class MenuSectionComponent {
  @Input({ required: true }) dishes: string[] | string | undefined = [];
  @Input({ required: true }) title: string = '';
  @Input({ required: true }) icon: string = '';

  @Input({ required: false }) meat_label: boolean[] = [
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ];
  @Input({ required: false }) fish_label: boolean[] = [
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ];
  @Input({ required: false }) vegan_label: boolean[] = [
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ];
}
