/*
 * Copyright (c) 2026. Yann D'Isanto
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {Consumer, DomainEvent, DomainEventBus, DomainEventType, Subscription} from './domain.events';

/** Told of each consumer that throws, with the event it was given. */
export type ConsumerErrorHandler = (event: DomainEvent, error: unknown) => void;

/**
 * Delivers each event synchronously to the subscribers of its class, in subscription order. A subscription removed
 * while an event is being published does not receive it anymore.
 *
 * A consumer that throws does not stop the delivery: the error goes to `console.error` and to the `onConsumerError`
 * handler, and the next consumers still receive the event.
 */
export class InMemoryDomainEventBus implements DomainEventBus {

  private readonly subscriptions = new Set<EventSubscription>();

  constructor(private readonly onConsumerError?: ConsumerErrorHandler) {
  }

  subscribe<T extends DomainEvent>(eventType: DomainEventType<T>, consumer: Consumer<T>): Subscription {
    const subscription = new EventSubscription(eventType, consumer as Consumer<DomainEvent>, this.subscriptions);
    this.subscriptions.add(subscription);
    return subscription;
  }

  publish(event: DomainEvent): void {
    this.subscriptions.forEach(subscription => {
      try {
        subscription.deliver(event);
      } catch (error) {
        this.consumerFailed(event, error);
      }
    });
  }

  private consumerFailed(event: DomainEvent, error: unknown) {
    // the event itself, never its class name: the production build minifies class names
    console.error('Domain event consumer failed', event, error);
    try {
      this.onConsumerError?.(event, error);
    } catch (handlerError) {
      console.error('Domain event consumer error handler failed', handlerError);
    }
  }
}

class EventSubscription implements Subscription {

  constructor(
    private readonly eventType: DomainEventType<DomainEvent>,
    private readonly consumer: Consumer<DomainEvent>,
    private readonly subscriptions: Set<EventSubscription>) {
  }

  deliver(event: DomainEvent) {
    // by class, never by class name: the production build minifies class names, and several classes can end up with
    // the same one
    if (event instanceof this.eventType) {
      this.consumer(event);
    }
  }

  unsubscribe(): void {
    this.subscriptions.delete(this);
  }
}
