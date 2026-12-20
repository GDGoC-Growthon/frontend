// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Stage } from './Stage'

it('화면과 바깥 여백의 우클릭 및 이미지 끌기를 막고 일반 클릭과 입력은 허용한다', () => {
  const { unmount } = render(
    <Stage>
      <img alt="교실" />
      <input aria-label="목표" />
    </Stage>,
  )
  const image = screen.getByRole('img')
  const field = screen.getByRole('textbox')
  expect(fireEvent.contextMenu(document.body)).toBe(false)
  expect(fireEvent.contextMenu(image)).toBe(false)
  expect(fireEvent.dragStart(image)).toBe(false)
  expect(fireEvent.click(image)).toBe(true)
  expect(fireEvent.mouseDown(field)).toBe(true)
  expect(fireEvent.keyDown(field, { key: 'a' })).toBe(true)
  unmount()
  expect(fireEvent.contextMenu(document.body)).toBe(true)
  expect(fireEvent.dragStart(document.body)).toBe(true)
})
