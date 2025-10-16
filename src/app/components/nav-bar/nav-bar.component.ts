import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-nav-bar',
  imports: [CommonModule],
  templateUrl: './nav-bar.component.html',
  styleUrls: ['./nav-bar.component.scss'],
})
export class NavBarComponent implements OnInit { 
  brandName = 'MyApp';
  userName = 'User';

  navItems = [
    { name: 'Home', href: '#', active: true },
    { name: 'Features', href: '#', active: false },
    { name: 'About', href: '#', active: false }
  ];

  dropdownItems = [
    { name: 'Web Design', href: '#' },
    { name: 'Development', href: '#' },
    { name: 'Consulting', href: '#' }
  ];

  constructor(private http: HttpClient) { 

  }

  ngOnInit() {
    // Initialization logic if needed
    // Make HTTP call to fetch nonce when component loads
    
    // this.http.get('http://localhost:3001/api/nonce').subscribe({
    //   next: (response) => {
    //     console.log('Nonce API Response:', response);
    //   },
    //   error: (error) => {
    //     console.error('Error fetching nonce:', error);
    //   }
    // });

    this.http.get('https://jsonplaceholder.typicode.com/posts').subscribe({
      next: (response) => {
        console.log('Posts API Response:', response);
      },
      error: (error) => {
        console.error('Error fetching posts:', error);
      }
    });
  }
}
