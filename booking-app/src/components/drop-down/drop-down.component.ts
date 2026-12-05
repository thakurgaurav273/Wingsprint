import { Component, Input } from '@angular/core';

export interface IOptionsProps {
  id: string,
  title: string,
  onClick?: ()=> void,
  iconUrl?: string,
}
@Component({
  selector: 'app-drop-down',
  imports: [],
  templateUrl: './drop-down.component.html',
  styleUrl: './drop-down.component.scss'
})
export class DropDownComponent {
  @Input() options!: IOptionsProps[];
}
