import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-no9ta-logo',
  standalone: true,
  templateUrl: './no9ta-logo.html',
  styleUrl: './no9ta-logo.scss',
})
export class No9taLogo {
  @Input() size: 'sm' | 'md' | 'lg' = 'md';
  @Input() showName = false;
}
