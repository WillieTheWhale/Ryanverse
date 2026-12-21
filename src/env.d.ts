/// <reference types="astro/client" />
declare namespace App {
  interface Locals {
    /** Whoever is signed in to the desk. Set only for the desk, the editor and their requests. */
    person?: import('./server/people').Person | null;
  }
}
